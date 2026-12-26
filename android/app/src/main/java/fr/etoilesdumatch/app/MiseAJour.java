package fr.etoilesdumatch.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.function.IntConsumer;

/**
 * Cherche une nouvelle version publiée sur GitHub et la télécharge. Rien ne se fait sans un geste de la personne,
 * et Android refuse une application qui n'a pas la même signature.
 */
class MiseAJour {
  private static final String APPLICATION = "Etoiles-du-match-Android.apk";

  private final File dossier;
  private String version, adresse, empreinte;
  private long taille;

  MiseAJour(Context contexte) {
    dossier = new File(contexte.getCacheDir(), "maj");
    dossier.mkdirs();
  }

  File fichier() { return new File(dossier, APPLICATION); }

  /** La version disponible, ou null si l'application est à jour. */
  String chercher() throws Exception {
    HttpURLConnection lien = ouvrir(BuildConfig.MAJ);
    lien.setRequestProperty("Accept", "application/vnd.github+json");
    ByteArrayOutputStream texte = new ByteArrayOutputStream();
    try (InputStream entree = lien.getInputStream()) {
      byte[] morceau = new byte[8192];
      for (int n; (n = entree.read(morceau)) >= 0;) texte.write(morceau, 0, n);
    }
    JSONObject publication = new JSONObject(new String(texte.toByteArray(), StandardCharsets.UTF_8));
    String etiquette = publication.getString("tag_name");
    if (!etiquette.matches("v\\d+\\.\\d+\\.\\d+") || !plusRecente(etiquette.substring(1), BuildConfig.VERSION_NAME)) return null;
    JSONArray fichiers = publication.getJSONArray("assets");
    for (int i = 0; i < fichiers.length(); i++) {
      JSONObject f = fichiers.getJSONObject(i);
      String controle = f.optString("digest");
      if (!APPLICATION.equals(f.getString("name")) || !controle.matches("sha256:[0-9a-f]{64}")) continue;
      version = etiquette.substring(1);
      adresse = f.getString("browser_download_url");
      taille = f.getLong("size");
      empreinte = controle.substring(7);
      return version;
    }
    return null; // version sans application Android, ou pas encore ajoutée
  }

  void telecharger(IntConsumer progression) throws Exception {
    if (adresse == null) throw new IOException("Rien à télécharger");
    Fichiers.vider(dossier);
    File provisoire = new File(dossier, "telechargement");
    MessageDigest calcul = Fichiers.empreinte();
    long recu = 0;
    int annonce = -1;
    try (InputStream entree = ouvrir(adresse).getInputStream(); FileOutputStream sortie = new FileOutputStream(provisoire)) {
      byte[] morceau = new byte[65536];
      for (int n; (n = entree.read(morceau)) >= 0;) {
        sortie.write(morceau, 0, n);
        calcul.update(morceau, 0, n);
        recu += n;
        int pourcent = (int) Math.min(100, recu * 100 / Math.max(1, taille));
        if (pourcent != annonce) progression.accept(annonce = pourcent);
      }
    }
    StringBuilder obtenue = new StringBuilder();
    for (byte o : calcul.digest()) obtenue.append(String.format("%02x", o));
    if (!obtenue.toString().equals(empreinte)) {
      provisoire.delete();
      throw new IOException("Fichier téléchargé incomplet ou modifié");
    }
    if (!provisoire.renameTo(fichier())) throw new IOException("Téléchargement impossible à ranger");
  }

  private static HttpURLConnection ouvrir(String adresse) throws IOException {
    HttpURLConnection lien = (HttpURLConnection) new URL(adresse).openConnection();
    lien.setConnectTimeout(15000);
    lien.setReadTimeout(30000);
    if (lien.getResponseCode() != 200) throw new IOException("Réponse " + lien.getResponseCode());
    return lien;
  }

  static boolean plusRecente(String a, String b) {
    String[] x = a.split("\\."), y = b.split("\\.");
    for (int i = 0; i < 3; i++) {
      int d = Integer.parseInt(x[i]) - Integer.parseInt(y[i]);
      if (d != 0) return d > 0;
    }
    return false;
  }
}
