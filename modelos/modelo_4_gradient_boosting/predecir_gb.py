"""Exporta las predicciones del Gradient Boosting de seis variables del Avance 2.

Reproduce los cortes de 2022 y 2023 del panel principal y comprueba el skill
contra la tabla de métricas antes de guardar las predicciones y el modelo 2023.

Se corre contra la carpeta del TT, porque necesita su panel y sus funciones:
  python modelos/modelo_4_gradient_boosting/predecir_gb.py --tt1 ../TT1
"""
import argparse, pathlib, sys

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone

AQUI = pathlib.Path(__file__).resolve().parent
COLUMNAS = ["sol_otorgadas_lag1", "sol_share_lag1", "sol_total_lag1",
            "pct_peru_lag1", "mean_age_lag1", "rate_lag2"]

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tt1", default=str(AQUI.parents[2] / "TT1"))
    a = ap.parse_args()
    tt1 = pathlib.Path(a.tt1).resolve()
    sys.path.insert(0, str(tt1 / "src" / "modelo_4_variables"))
    from train_modelo4 import MODELOS, skill, agregar_derivadas, cargar_panel  # noqa: E402

    p = agregar_derivadas(cargar_panel())
    p["redistribucion"] = p["rate"] - p["rate_lag1"]
    metricas = pd.read_csv(AQUI / "metricas_modelo4.csv")
    referencia = metricas.query(
        "pregunta == 'redistribucion' and conjunto == 'seleccionadas' and modelo == 'gradient_boosting'"
    ).set_index("anio_test")

    tablas = []
    for anio in (2022, 2023):
        tr, te = p[p["ANIO"] < anio], p[p["ANIO"] == anio]
        modelo = clone(MODELOS["gradient_boosting"]).fit(tr[COLUMNAS].to_numpy(), tr["redistribucion"].to_numpy())
        pred = modelo.predict(te[COLUMNAS].to_numpy())
        y = te["redistribucion"].to_numpy()
        s = skill(y, pred, np.zeros_like(y))
        assert abs(s - referencia.loc[anio, "skill"]) < 1e-9, f"{anio}: skill {s} no coincide con la referencia"
        print(f"{anio}: skill {s:+.4f} (seis variables)")
        t = te[["CODREGEO", "REGION", "ANIO", "rate_lag1", "rate", "redistribucion"]].copy()
        t["predicho"] = pred
        t["error"] = pred - y
        t["rate_predicho"] = t["rate_lag1"] + pred
        tablas.append(t)
    pd.concat(tablas).sort_values(["ANIO", "CODREGEO"]).to_csv(AQUI / "predicciones_gb.csv", index=False)
    joblib.dump(modelo, AQUI / "redistribucion_gradient_boosting_6var.pkl")
    print(f"OK {AQUI / 'predicciones_gb.csv'}")

if __name__ == "__main__":
    main()
