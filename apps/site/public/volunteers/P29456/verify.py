"""Exact check of the finite part of the proof (Lemma 2). Python 3, no packages, no floating point.

R(t) = F(t) - G(t) for t > 1, where
  F(t) = (1 + t + t^2) / sqrt(t^3 (1 + t))   decreases,
  G(t) = (39t - 4) / (20 t^(5/2))            decreases,
so R(t) <= F(l) - G(h) whenever 1 <= l <= t <= h. Everything is scaled by Q and rounded so that
each number B below is at least Q times the weight, and each q is at most Q times the pivot.
"""
from math import isqrt

Q = 10 ** 12


def F_up(l, H):
    """An integer >= Q F(l/H)."""
    return isqrt((H * H + l * H + l * l) ** 2 * Q * Q // (l ** 3 * (H + l))) + 1


def G_down(h, H):
    """An integer <= Q G(h/H)."""
    return isqrt((39 * h - 4 * H) ** 2 * H ** 3 * Q * Q // (400 * h ** 5))


def next_pivot(K, B, q):
    """An integer <= K - B^2/q."""
    return K - (B * B // q + 1)


def least_last_pivot(K, edges, H):
    """Starting ratio u in (0, 1], cut into H cells [i/H, (i+1)/H]. All pivots must stay positive."""
    least = K
    for i in range(H):
        q = K
        for j in range(edges):
            if j == 0:
                B = 39 * Q // 20 - Q * i // (5 * H) + 1      # r(u) <= 39/20 - u/5
            else:
                B = F_up(j * H + i, H) - G_down(j * H + i + 1, H)
            assert B > 0
            q = next_pivot(K, B, q)
            assert q > 0, "a pivot is not positive"
        least = min(least, q)
    return least


# (a) K = 2.009: 200 edges by cells, then every later edge has weight at most F(200) <= K/2.
K = 2009 * Q // 1000
last = least_last_pivot(K, 200, 500)
assert 2 * last >= K and 2 * F_up(200, 1) <= K
print("(a) K = 2.009 holds for paths of every length. Least pivot after 200 edges:", last / Q)

# (b) K = 2, at most 28 edges (29 vertices), 0 < u <= 1.
print("(b) K = 2 holds for 29 vertices. Least last pivot:", least_last_pivot(2 * Q, 28, 60000) / Q)

# (c) K = 2, at most 27 edges (28 vertices), u > 1: one bound for all weights.
H = 2000
top = max(max(F_up(l, H) - G_down(l + 1, H) for l in range(H, 200 * H)), F_up(200, 1))
q = 2 * Q
for _ in range(27):
    q = next_pivot(2 * Q, top, q)
    assert q > 0
print("(c) K = 2 holds for 28 vertices when u > 1. Largest weight at most:", top / Q)
