"""Enregistre les poids du modèle sur 8 bits (quatre fois plus léger), avec une échelle par canal.

Ils sont reconvertis en float32 au chargement : seul l'arrondi des poids change, le calcul reste le même.
Usage : python alleger-modele.py u2net_human_seg.onnx src/detourage/modele.onnx
"""
import sys

import numpy as np
import onnx
import onnx.version_converter
from onnx import numpy_helper

modele = onnx.load(sys.argv[1])
graphe = modele.graph
poids = {p.name: p for p in graphe.initializer}
# Des poids déjà enregistrés en demi-précision sont d'abord repris en float32.
for noeud in [n for n in graphe.node if n.op_type == "Cast" and n.input[0] in poids]:
    valeurs = numpy_helper.to_array(poids[noeud.input[0]]).astype(np.float32)
    graphe.initializer.remove(poids.pop(noeud.input[0]))
    graphe.initializer.append(numpy_helper.from_array(valeurs, noeud.output[0]))
    graphe.node.remove(noeud)

conversions = []
for p in list(graphe.initializer):
    valeurs = numpy_helper.to_array(p)
    if p.data_type != onnx.TensorProto.FLOAT or valeurs.ndim != 4 or valeurs.size < 256:
        continue
    echelles = np.maximum(np.abs(valeurs).max(axis=(1, 2, 3)) / 127, 1e-12).astype(np.float32)
    entiers = np.clip(np.round(valeurs / echelles[:, None, None, None]), -127, 127).astype(np.int8)
    graphe.initializer.remove(p)
    graphe.initializer.extend([numpy_helper.from_array(entiers, p.name + "_i8"), numpy_helper.from_array(echelles, p.name + "_echelle")])
    conversions.append(onnx.helper.make_node("DequantizeLinear", [p.name + "_i8", p.name + "_echelle"], [p.name], axis=0))
noeuds = conversions + list(graphe.node)
del graphe.node[:]
graphe.node.extend(noeuds)
for domaine in modele.opset_import:
    if domaine.domain in ("", "ai.onnx") and domaine.version < 13:
        print("Version d'opérateurs", domaine.version, "vers 13")
        modele = onnx.version_converter.convert_version(modele, 13)
        break
utiles = {entree for noeud in modele.graph.node for entree in noeud.input}
for p in [p for p in modele.graph.initializer if p.name not in utiles]:
    modele.graph.initializer.remove(p)
onnx.checker.check_model(modele)
onnx.save(modele, sys.argv[2])
