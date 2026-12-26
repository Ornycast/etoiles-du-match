package fr.etoilesdumatch.app;

import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.ColorSpace;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Base64OutputStream;
import android.util.JsonReader;
import android.util.JsonWriter;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.FilterOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.StringWriter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.Set;
import java.util.regex.Pattern;

/** Le match, les images et les fichiers de configuration, au même format que la version Windows (configuration.js). */
class Fichiers {
  private static final Pattern NOM_IMAGE = Pattern.compile("[0-9a-f]{20}\\.(jpg|jpeg|jfif|png|webp|avif|bmp|gif|svg)");
  /** Plus grand côté gardé : celui des photos détourées. Les photos d'un téléphone sont bien plus grandes. */
  private static final int COTE = 1600;
  private static final int POIDS = 1500000;

  private final Context contexte;
  private final File match;
  private final File images;

  Fichiers(Context contexte) {
    this.contexte = contexte;
    match = new File(contexte.getFilesDir(), "match.json");
    images = new File(contexte.getFilesDir(), "images");
    images.mkdirs();
  }

  synchronized String lireMatch() {
    try {
      return new String(Files.readAllBytes(match.toPath()), StandardCharsets.UTF_8);
    } catch (IOException e) {
      return null;
    }
  }

  synchronized boolean enregistrerMatch(String contenu) {
    File provisoire = new File(match.getPath() + ".tmp");
    try (FileOutputStream sortie = new FileOutputStream(provisoire)) {
      sortie.write(contenu.getBytes(StandardCharsets.UTF_8));
      sortie.getFD().sync();
    } catch (IOException e) {
      return false;
    }
    return provisoire.renameTo(match);
  }

  /** Efface les images dont le match enregistré ne se sert plus. */
  void nettoyerImages() {
    String contenu = lireMatch();
    File[] toutes = images.listFiles();
    if (contenu == null || toutes == null) return;
    for (File image : toutes) if (!contenu.contains(image.getName())) image.delete();
  }

  InputStream image(String nom) throws IOException {
    if (!NOM_IMAGE.matcher(nom).matches()) throw new FileNotFoundException(nom);
    return new FileInputStream(new File(images, nom));
  }

  String ranger(byte[] contenu, String extension) throws IOException {
    StringBuilder nom = new StringBuilder();
    for (byte o : empreinte().digest(contenu)) nom.append(String.format("%02x", o));
    nom.setLength(20);
    nom.append('.').append(extension);
    if (!NOM_IMAGE.matcher(nom).matches()) throw new IOException("Format d'image inconnu");
    Files.write(new File(images, nom.toString()).toPath(), contenu);
    return nom.toString();
  }

  static MessageDigest empreinte() {
    try {
      return MessageDigest.getInstance("SHA-256");
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  File nouvellePhoto() throws IOException {
    File dossier = new File(contexte.getCacheDir(), "photo");
    dossier.mkdirs();
    return File.createTempFile("photo", ".jpg", dossier);
  }

  /** Range une photo choisie ou prise. Une grande photo est réduite ; les formats que Windows ne lit pas (HEIC) sont convertis. */
  String rangerPhoto(Uri adresse) throws IOException {
    byte[] contenu;
    try (InputStream entree = contexte.getContentResolver().openInputStream(adresse)) {
      contenu = lireTout(entree);
    }
    String debut = new String(contenu, 0, Math.min(contenu.length, 1000), StandardCharsets.UTF_8);
    if (debut.contains("<svg") || (debut.startsWith("<?xml") && "image/svg+xml".equals(contexte.getContentResolver().getType(adresse)))) return ranger(contenu, "svg");
    if (debut.startsWith("GIF8")) return ranger(contenu, "gif");
    String[] tel = new String[1];
    Bitmap image = ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(contenu)), (decodeur, infos, source) -> {
      int l = infos.getSize().getWidth();
      int h = infos.getSize().getHeight();
      String type = infos.getMimeType();
      if (Math.max(l, h) <= COTE && contenu.length <= POIDS && Set.of("image/jpeg", "image/png", "image/webp").contains(type)) tel[0] = type.substring(6);
      double echelle = tel[0] != null ? 0.05 : Math.min(1, (double) COTE / Math.max(l, h));
      decodeur.setTargetSize(Math.max(1, (int) Math.round(l * echelle)), Math.max(1, (int) Math.round(h * echelle)));
      decodeur.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
      decodeur.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
    });
    try {
      if (tel[0] != null) return ranger(contenu, tel[0].equals("jpeg") ? "jpg" : tel[0]);
      ByteArrayOutputStream sortie = new ByteArrayOutputStream();
      boolean transparente = image.hasAlpha();
      image.compress(transparente ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 92, sortie);
      return ranger(sortie.toByteArray(), transparente ? "png" : "jpg");
    } finally {
      image.recycle();
    }
  }

  /** Fichier autonome : {format, version, contenu, images en base64}. Écrit au fil de l'eau, il peut être lourd. */
  File exporter(String entete, String contenu, String noms, String nom) throws Exception {
    File dossier = new File(contexte.getCacheDir(), "envoi");
    vider(dossier);
    dossier.mkdirs();
    File fichier = new File(dossier, nom);
    JSONArray liste = new JSONArray(noms);
    try (OutputStream sortie = new BufferedOutputStream(new FileOutputStream(fichier))) {
      ecrire(sortie, entete.substring(0, entete.length() - 1) + ",\"contenu\":" + contenu + ",\"images\":{");
      boolean premiere = true;
      for (int i = 0; i < liste.length(); i++) {
        File image = new File(images, liste.getString(i));
        if (!NOM_IMAGE.matcher(image.getName()).matches() || !image.exists()) continue;
        ecrire(sortie, (premiere ? "\"" : ",\"") + image.getName() + "\":\"");
        premiere = false;
        try (Base64OutputStream base64 = new Base64OutputStream(new FilterOutputStream(sortie) {
          @Override public void write(byte[] b, int o, int l) throws IOException { out.write(b, o, l); }
          @Override public void close() { /* la suite du fichier reste à écrire */ }
        }, Base64.NO_WRAP)) {
          Files.copy(image.toPath(), base64);
        }
        ecrire(sortie, "\"");
      }
      ecrire(sortie, "}}");
    }
    return fichier;
  }

  private static void ecrire(OutputStream sortie, String texte) throws IOException { sortie.write(texte.getBytes(StandardCharsets.UTF_8)); }

  /** Range les images du fichier et rend le reste à la page, qui vérifie le format. */
  JSONObject importer(Uri adresse) throws Exception {
    JSONObject lu = new JSONObject();
    JSONArray rangees = new JSONArray();
    try (JsonReader json = new JsonReader(new InputStreamReader(contexte.getContentResolver().openInputStream(adresse), StandardCharsets.UTF_8))) {
      json.beginObject();
      while (json.hasNext()) {
        switch (json.nextName()) {
          case "format": lu.put("format", json.nextString()); break;
          case "version": lu.put("version", json.nextInt()); break;
          case "contenu":
            StringWriter texte = new StringWriter();
            copier(json, new JsonWriter(texte));
            lu.put("contenu", texte.toString());
            break;
          case "images":
            json.beginObject();
            while (json.hasNext()) {
              String nom = json.nextName();
              if (!NOM_IMAGE.matcher(nom).matches()) { json.skipValue(); continue; }
              Files.write(new File(images, nom).toPath(), Base64.decode(json.nextString(), Base64.DEFAULT));
              rangees.put(nom);
            }
            json.endObject();
            break;
          default: json.skipValue();
        }
      }
      json.endObject();
    }
    return lu.put("images", rangees);
  }

  private static void copier(JsonReader de, JsonWriter vers) throws IOException {
    switch (de.peek()) {
      case BEGIN_OBJECT:
        de.beginObject();
        vers.beginObject();
        while (de.hasNext()) { vers.name(de.nextName()); copier(de, vers); }
        de.endObject();
        vers.endObject();
        break;
      case BEGIN_ARRAY:
        de.beginArray();
        vers.beginArray();
        while (de.hasNext()) copier(de, vers);
        de.endArray();
        vers.endArray();
        break;
      case STRING: vers.value(de.nextString()); break;
      case NUMBER: vers.value(new BigDecimal(de.nextString())); break;
      case BOOLEAN: vers.value(de.nextBoolean()); break;
      case NULL: de.nextNull(); vers.nullValue(); break;
      default: throw new IOException("Fichier illisible");
    }
  }

  /** Copie à l'endroit choisi, et rend le nom que la personne lui a donné. */
  String copierVers(File source, Uri cible) throws IOException {
    try (OutputStream sortie = contexte.getContentResolver().openOutputStream(cible, "wt")) {
      Files.copy(source.toPath(), sortie);
    }
    try (Cursor c = contexte.getContentResolver().query(cible, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
      return c != null && c.moveToFirst() ? c.getString(0) : source.getName();
    }
  }

  static void vider(File dossier) {
    File[] contenu = dossier.listFiles();
    if (contenu != null) for (File f : contenu) f.delete();
  }

  private static byte[] lireTout(InputStream entree) throws IOException {
    if (entree == null) throw new FileNotFoundException();
    ByteArrayOutputStream sortie = new ByteArrayOutputStream();
    byte[] morceau = new byte[65536];
    for (int n; (n = entree.read(morceau)) >= 0;) sortie.write(morceau, 0, n);
    return sortie.toByteArray();
  }
}
