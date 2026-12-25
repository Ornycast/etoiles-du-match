"""Enregistre les poids du modèle en demi-précision (deux fois plus léger).

Ils sont reconvertis en float32 au chargement : le calcul reste le même.
Usage : python alleger-modele.py u2net_human_seg.onnx src/detourage/modele.onnx
"""
import sys

import numpy as np
import onnx
from onnx import numpy_helper

modele = onnx.load(sys.argv[1])
graphe = modele.graph
conversions = []
for poids in list(graphe.initializer):
    if poids.data_type != onnx.TensorProto.FLOAT:
        continue
    valeurs = numpy_helper.to_array(poids)
    if valeurs.size < 256 or np.abs(valeurs).max() > 60000:
        continue
    nom = poids.name
    graphe.initializer.remove(poids)
    graphe.initializer.append(numpy_helper.from_array(valeurs.astype(np.float16), nom + "_f16"))
    conversions.append(onnx.helper.make_node("Cast", [nom + "_f16"], [nom], to=onnx.TensorProto.FLOAT))
noeuds = conversions + list(graphe.node)
del graphe.node[:]
graphe.node.extend(noeuds)
entrees = [e for e in graphe.input if e.name not in {c.output[0] for c in conversions}]
del graphe.input[:]
graphe.input.extend(entrees)
onnx.checker.check_model(modele)
onnx.save(modele, sys.argv[2])
