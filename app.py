# app.py — OBT Resonance Lab + Infosophy (Greimel) overlay • Flask 3.x
from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List
import math
import numpy as np
from flask import Flask, render_template, request, jsonify, redirect
from urllib.parse import unquote

app = Flask(
    __name__,
    static_url_path="/static",
    static_folder="static",
    template_folder="templates",
)

# --------- URL normalizer (guards against stray quotes or /https://...) ----------
@app.before_request
def _normalize_paths():
    p = request.path or ""
    if "%22" in p or "%27" in p or '"' in p or "'" in p:
        clean = unquote(p).replace('"', "").replace("'", "")
        if clean != p:
            qs = ("?" + request.query_string.decode()) if request.query_string else ""
            return redirect(clean + qs, code=301)
    if p.startswith("/https://") or p.startswith("/http://"):
        return redirect(p[1:], code=301)

# ----------------------------- problem registry ---------------------------------
@dataclass
class Problem:
    key: str
    title: str
    poetic: str
    freq: float            # nominal resonance frequency (arbitrary units)
    A: np.ndarray          # toy Hermitian operator
    color: str

def op(*rows: List[float]) -> np.ndarray:
    return np.array(rows, dtype=float)

PROBLEMS: Dict[str, Problem] = {
    "pnp": Problem(
        key="pnp",
        title="P vs NP",
        poetic="Symmetry of Resonance (Find ≡ Verify)",
        freq=1.00,
        A=op([2.0, -0.3, 0.0],
             [-0.3, 1.6, -0.25],
             [0.0, -0.25, 1.2]),
        color="#e0d216",
    ),
    "rh": Problem(
        key="rh",
        title="Riemann Hypothesis",
        poetic="Silence of Zeros / Song of Primes",
        freq=2.35,
        A=op([1.8, 0.4, 0.0],
             [0.4, 1.8, 0.4],
             [0.0, 0.4, 1.8]),
        color="#7dd3fc",
    ),
    "ns": Problem(
        key="ns",
        title="Navier–Stokes (3D)",
        poetic="Dance of Intention (Smoothness)",
        freq=0.72,
        A=op([1.3, -0.35, 0.0],
             [-0.35, 1.7, -0.35],
             [0.0, -0.35, 1.3]),
        color="#34d399",
    ),
    "ym": Problem(
        key="ym",
        title="Yang–Mills + Mass Gap",
        poetic="Melody of Matter (Gap > 0)",
        freq=1.85,
        A=op([2.2, -0.5, 0.0],
             [-0.5, 2.2, -0.5],
             [0.0, -0.5, 2.2]),
        color="#fca5a5",
    ),
    "hodge": Problem(
        key="hodge",
        title="Hodge Conjecture",
        poetic="Symmetry of Light (H^{k,k})",
        freq=1.40,
        A=op([1.6, 0.25, 0.0],
             [0.25, 1.4, 0.25],
             [0.0, 0.25, 1.6]),
        color="#c084fc",
    ),
    "bsd": Problem(
        key="bsd",
        title="Birch–Swinnerton–Dyer",
        poetic="Melody of Healing (rank ↔ ord)",
        freq=2.02,
        A=op([1.5, -0.2, 0.0],
             [-0.2, 1.1, -0.2],
             [0.0, -0.2, 0.9]),
        color="#93c5fd",
    ),
    "poincare": Problem(
        key="poincare",
        title="Poincaré Conjecture",
        poetic="Simplicity of Unity (S^3)",
        freq=0.50,
        A=op([1.2, 0.0, 0.0],
             [0.0, 1.1, 0.0],
             [0.0, 0.0, 1.0]),
        color="#fbbf24",
    ),
}

# ----------------------------- math helpers -------------------------------------
def student_t_pdf(x: float, nu: float, mu: float, sigma: float) -> float:
    """Student's t density (Kruger NP / Artificial Reality control)."""
    if sigma <= 0 or nu <= 0:
        return 0.0
    z = (x - mu) / sigma
    c = math.gamma((nu + 1) / 2) / (math.sqrt(nu * math.pi) * math.gamma(nu / 2))
    return c * (1 + (z * z) / nu) ** (-(nu + 1) / 2)

def spectral_summary(A: np.ndarray) -> Dict[str, float]:
    vals = np.linalg.eigvalsh(A)
    vals.sort()
    gap = float(vals[0])
    spread = float(vals[-1] - vals[0])
    cond = float(vals[-1] / (vals[0] + 1e-9))
    trace = float(np.trace(A))
    return {"gap": gap, "spread": spread, "cond": cond, "trace": trace}

# --------------------------------- routes ---------------------------------------
@app.route("/")
def index():
    problems_slim = [
        {"key": p.key, "title": p.title, "poetic": p.poetic, "freq": float(p.freq), "color": p.color}
        for p in PROBLEMS.values()
    ]
    return render_template("index.html", problems=problems_slim)

@app.route("/api/compute", methods=["POST"])
def compute():
    data = request.get_json(force=True)
    mu = float(data.get("mu", 1.2))
    sigma = float(data.get("sigma", 0.65))
    nu = float(data.get("nu", 3.0))
    alpha = float(data.get("alpha", 1.0))
    beta = float(data.get("beta", 0.6))
    regularizer = float(data.get("regularizer", 0.05))

    results: Dict[str, Dict[str, float]] = {}
    for k, p in PROBLEMS.items():
        A_reg = p.A + regularizer * np.eye(p.A.shape[0])
        s = spectral_summary(A_reg)
        B = alpha * s["gap"] - beta * (0.25 * s["spread"] + 0.75 * math.log1p(max(1e-9, s["cond"])))
        t = student_t_pdf(p.freq, nu, mu, sigma)
        w = max(0.0, t * math.exp(B))
        results[k] = {
            "title": p.title,
            "poetic": p.poetic,
            "freq": float(p.freq),
            "color": p.color,
            "t": float(t),
            "gap": float(s["gap"]),
            "spread": float(s["spread"]),
            "cond": float(s["cond"]),
            "trace": float(s["trace"]),
            "B": float(B),
            "w": float(w),
        }

    total_w = sum(r["w"] for r in results.values()) or 1.0
    for r in results.values():
        r["w_norm"] = float(r["w"] / total_w)

    return jsonify({
        "params": {"mu": mu, "sigma": sigma, "nu": nu, "alpha": alpha, "beta": beta, "regularizer": regularizer},
        "results": results
    })