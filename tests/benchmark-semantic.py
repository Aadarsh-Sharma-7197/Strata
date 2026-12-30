"""Offline scale test. No production records, API calls, or paid infrastructure."""
import json
import random
import time
from pathlib import Path

import faiss
import numpy as np
from model2vec import StaticModel

MODEL = "minishlab/potion-base-8M"
N = 100_000
rng = random.Random(187)
cases = json.loads(Path("tests/semantic-cases.json").read_text(encoding="utf8"))
faiss.omp_set_num_threads(2)
model = StaticModel.from_pretrained(MODEL)
projects = "Atlas Birch Copper Delta Eclipse Finch Grove Harbor Indigo Jade Kite Lunar".split()
kinds = ["Task", "Decision", "Status update", "Pull request", "Meeting notes", "Document"]
actions = ["Review pending", "Waiting on vendor", "Needs QA", "Resolved", "Follow up", "In progress"]
teams = "Platform Operations Quality Product Sales Design Delivery People".split()
def record(i):
    topic = i % len(cases)
    return (f"{rng.choice(projects)} {rng.choice(kinds)} {i}. {cases[topic][0]} "
            f"{rng.choice(actions)} by {rng.choice(teams)}. Sprint {rng.randrange(1, 99)}.")
def encode(texts):
    vec = np.ascontiguousarray(model.encode(texts), dtype="float32")
    faiss.normalize_L2(vec)
    return vec
def clock():
    return time.perf_counter() * 1000
def percentiles(samples):
    return {f"p{q}": round(float(np.percentile(samples, q, method="higher")), 3)
            for q in (50, 95, 99, 100)}
# Separate indexes by tenant. Control is an exact query match in a different tenant.
indexes = {}
start = clock()
for offset in range(0, N, 1000):
    vectors = encode([record(i) for i in range(offset, offset+1000)])
    if offset == 0:
        indexes["team"] = faiss.IndexFlatIP(vectors.shape[1])
    indexes["team"].add(vectors)
build_ms = clock() - start
indexes["control"] = faiss.IndexFlatIP(indexes["team"].d)
indexes["control"].add(encode([cases[0][1]]))
assert indexes["team"].ntotal == N
queries = [(i, query) for i, row in enumerate(cases) for query in row[1:]]
samples = []
for run in range(5):
    rng.shuffle(queries)
    for expected, query in queries:
        start = clock()
        vec = encode([query])
        mid = clock()
        scores, ids = indexes["team"].search(vec, 12)
        finish = clock()
        assert len(ids[0]) == 12 and np.all(ids >= 0)
        matches = [int(k) % len(cases) == expected for k in ids[0]]
        samples.append(dict(topic=expected, repeat=run, top1=matches[0],
                            precision12=sum(matches)/12, embed=mid-start,
                            search=finish-mid, total=finish-start))
summary = dict(model=MODEL, dimensions=indexes["team"].d, records=N, unique_queries=len(queries),
               samples=len(samples), build_ms=round(build_ms),
               top1=sum(r["top1"] for r in samples)/len(samples),
               precision12=sum(r["precision12"] for r in samples)/len(samples),
               under_1s=sum(r["total"] < 1000 for r in samples),
               **{k+"_ms": percentiles([r[k] for r in samples]) for k in ("embed","search","total")})
Path("test-results").mkdir(exist_ok=True)
Path("test-results/local-semantic.json").write_text(json.dumps(dict(summary=summary, samples=samples), indent=2))
print(json.dumps(summary))
