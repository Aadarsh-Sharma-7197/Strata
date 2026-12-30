import type { PubSubClient } from "@ably/pubsub-device";

// Only revision hints cross the socket. Every board read rechecks membership.
export function subscribe(
  url: string,
  workspace: string,
  onRefresh: () => void,
  status: (live: boolean) => void,
) {
  let stopped = false;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout>;
  let socket: PubSubClient | undefined;
  const controller = new AbortController();

  async function credentials() {
    const res = await fetch(url + "?token=1", {
      cache: "no-store",
      signal: controller.signal,
      redirect: "error",
    });
    if ([401, 403, 404].includes(res.status)) {
      if (!stopped) {
        status(false);
        onRefresh();
        disconnect();
      }
      throw Error("Membership expired");
    }
    if (!res.ok) throw Error("Realtime unavailable");
    const { token, channel } = await res.json();
    if (
      typeof token !== "string" ||
      !token ||
      typeof channel !== "string" ||
      !channel.startsWith(workspace + ".") ||
      !/^[a-f0-9]{32}$/.test(channel.slice(workspace.length + 1))
    )
      throw Error("Invalid channel");
    return { token, channel };
  }

  function retry() {
    if (stopped) return;
    const old = socket;
    socket = undefined;
    old?.close();
    status(false);
    clearTimeout(timer);
    timer = setTimeout(run, Math.min(60000, 2000 * 2 ** attempt++));
  }

  async function run() {
    let client: PubSubClient | undefined;
    try {
      const [{ createClient }, initial] = await Promise.all([
        import("@ably/pubsub-device"),
        credentials(),
      ]);
      if (stopped) return;
      let first = true;
      client = createClient({
        autoConnect: false,
        transports: ["web_socket"],
        logLevel: 0,
        authCallback(_, done) {
          if (first) {
            first = false;
            done(null, initial.token);
            return;
          }
          void credentials().then(
            (next) => {
              if (next.channel !== initial.channel || stopped || socket !== client) {
                done("Workspace membership changed", null);
                if (!stopped && socket === client) retry();
                return;
              }
              done(null, next.token);
            },
            () => done("Unable to renew subscription", null),
          );
        },
      });
      socket = client;
      const channel = client.channels.get("team:" + initial.channel);
      const current = () => !stopped && socket === client;
      const attached = () => {
        if (!current()) return;
        attempt = 0;
        status(true);
        onRefresh();
      };
      client.connection.on((change) => {
        if (!current()) return;
        if (change.current === "failed" || change.current === "closed") retry();
        else if (change.current !== "connected") status(false);
        else if (channel.state === "attached") attached();
      });
      channel.on("attached", attached);
      channel.on("failed", () => {
        if (current()) retry();
      });
      channel.on("suspended", () => {
        if (current()) status(false);
      });
      client.connect();
      await channel.subscribe("refresh", () => {
        if (current()) onRefresh();
      });
    } catch {
      if (!client || socket === client) retry();
    }
  }

  function disconnect() {
    stopped = true;
    controller.abort();
    clearTimeout(timer);
    socket?.close();
  }
  void run();
  return disconnect;
}
