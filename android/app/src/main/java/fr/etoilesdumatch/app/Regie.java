package fr.etoilesdumatch.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Montre les réglages du logiciel dans une page, et lui donne accès aux fichiers du téléphone (voir page/pont.js). */
public class Regie extends Activity {
  /** Domaine réservé par Google à cet usage : rien n'est demandé au réseau. */
  static final String SITE = "https://appassets.androidplatform.net/";
  private static final int WEBVIEW_MINIMUM = 114;
  private static final int IMAGE = 1, OUVRIR = 2, ENREGISTRER = 3, AUTORISER = 4;
  private static final Map<String, String> TYPES = Map.ofEntries(
      Map.entry("html", "text/html"), Map.entry("css", "text/css"), Map.entry("js", "text/javascript"), Map.entry("mjs", "text/javascript"),
      Map.entry("wasm", "application/wasm"), Map.entry("woff2", "font/woff2"), Map.entry("svg", "image/svg+xml"), Map.entry("png", "image/png"),
      Map.entry("jpg", "image/jpeg"), Map.entry("jpeg", "image/jpeg"), Map.entry("jfif", "image/jpeg"), Map.entry("webp", "image/webp"),
      Map.entry("avif", "image/avif"), Map.entry("bmp", "image/bmp"), Map.entry("gif", "image/gif"));

  private final ExecutorService travaux = Executors.newSingleThreadExecutor();
  private final ExecutorService reseau = Executors.newSingleThreadExecutor();
  private WebView page;
  private Fichiers fichiers;
  private MiseAJour miseAJour;
  private File photoPrise;
  private File aEnregistrer;
  private int demandeImage, demandeOuvrir, demandeEnregistrer;
  private volatile Uri recu; // fichier ouvert depuis une autre application, pas encore lu par la page

  @Override
  protected void onCreate(Bundle etat) {
    super.onCreate(etat);
    fichiers = new Fichiers(this);
    miseAJour = new MiseAJour(this);
    FrameLayout cadre = new FrameLayout(this);
    setContentView(cadre);
    if (Build.VERSION.SDK_INT >= 30) {
      // La page s'arrête aux barres du système et au clavier.
      getWindow().setDecorFitsSystemWindows(false);
      cadre.setOnApplyWindowInsetsListener((vue, marges) -> {
        Insets m = marges.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        vue.setPadding(m.left, m.top, m.right, m.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    if (versionWebView() < WEBVIEW_MINIMUM) {
      demanderWebView(cadre);
      return;
    }
    if (etat == null) noterFichierRecu(getIntent());
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
    page = new WebView(this);
    page.setBackgroundColor(Color.TRANSPARENT);
    WebSettings reglages = page.getSettings();
    reglages.setJavaScriptEnabled(true);
    reglages.setDomStorageEnabled(true);
    reglages.setAllowFileAccess(false);
    reglages.setAllowContentAccess(false);
    reglages.setTextZoom(100);
    page.setWebViewClient(new Local());
    page.addJavascriptInterface(new Pont(), "Android");
    cadre.addView(page, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    page.loadUrl(SITE + "src/regie.html");
  }

  private static int versionWebView() {
    PackageInfo webview = WebView.getCurrentWebViewPackage();
    try {
      return Integer.parseInt(webview.versionName.split("\\.")[0]);
    } catch (RuntimeException e) {
      return 0;
    }
  }

  private void demanderWebView(FrameLayout cadre) {
    TextView texte = new TextView(this);
    texte.setText(R.string.webview_ancien);
    texte.setTextSize(18);
    texte.setPadding(60, 120, 60, 60);
    texte.setOnClickListener(v -> {
      try {
        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview")));
      } catch (ActivityNotFoundException ignore) {
        // Pas de navigateur ni de Play Store : le texte dit déjà quoi faire.
      }
    });
    cadre.addView(texte);
  }

  @Override
  protected void onPause() {
    if (page != null) page.evaluateJavascript("window.pont && pont.mettreDeCote()", null);
    super.onPause();
  }

  @Override
  protected void onDestroy() {
    travaux.shutdown();
    reseau.shutdownNow();
    if (page != null) page.destroy();
    super.onDestroy();
  }

  /** Retour ferme d'abord ce qui est ouvert dans la page. */
  @Override
  @SuppressWarnings("deprecation")
  public void onBackPressed() {
    if (page == null) finish();
    else page.evaluateJavascript("window.pont ? pont.retour() : false", ferme -> { if (!"true".equals(ferme)) moveTaskToBack(true); });
  }

  @Override
  protected void onNewIntent(Intent intention) {
    super.onNewIntent(intention);
    noterFichierRecu(intention);
    if (recu != null && page != null) page.evaluateJavascript("window.pont && pont.fichierRecu()", null);
  }

  @SuppressWarnings("deprecation")
  private void noterFichierRecu(Intent intention) {
    if (intention == null || (intention.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
    Uri adresse = Intent.ACTION_VIEW.equals(intention.getAction()) ? intention.getData()
        : Intent.ACTION_SEND.equals(intention.getAction()) ? intention.<Uri>getParcelableExtra(Intent.EXTRA_STREAM) : null;
    // Une autre application ne doit pas pouvoir faire lire les fichiers privés de celle-ci.
    if (adresse != null && "content".equals(adresse.getScheme()) && !(getPackageName() + ".fichiers").equals(adresse.getAuthority())) recu = adresse;
  }

  /** Sert les pages de l'application et les images rangées. Aucune autre adresse n'est accessible. */
  private class Local extends WebViewClient {
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView vue, WebResourceRequest demande) {
      String adresse = demande.getUrl().toString();
      if (adresse.startsWith("data:") || adresse.startsWith("blob:")) return null;
      String chemin = demande.getUrl().getPath();
      try {
        if (!adresse.startsWith(SITE) || chemin == null || chemin.contains("..")) return refus();
        InputStream contenu = chemin.startsWith("/images/") ? fichiers.image(chemin.substring(8)) : getAssets().open(chemin.substring(1));
        String type = TYPES.getOrDefault(chemin.substring(chemin.lastIndexOf('.') + 1), "application/octet-stream");
        boolean texte = type.startsWith("text/");
        return new WebResourceResponse(type, texte ? "utf-8" : null, contenu);
      } catch (IOException e) {
        return refus();
      }
    }

    private WebResourceResponse refus() {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Absent", Map.of(), new ByteArrayInputStream(new byte[0]));
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView vue, WebResourceRequest demande) {
      return !demande.getUrl().toString().startsWith(SITE);
    }

    @Override
    public boolean onRenderProcessGone(WebView vue, RenderProcessGoneDetail detail) {
      // La page a manqué de mémoire : tout est enregistré au fur et à mesure, on la rouvre.
      page = null;
      vue.destroy();
      recreate();
      return true;
    }
  }

  /** Répond à une demande de la page : pont.reponse(numéro, valeur, erreur). */
  private void repondre(int demande, Object valeur, Throwable erreur) {
    String code = "pont.reponse(" + demande + "," + (valeur == null ? "null" : valeur instanceof String ? JSONObject.quote((String) valeur) : valeur)
        + "," + (erreur == null ? "null" : JSONObject.quote(String.valueOf(erreur.getMessage()))) + ")";
    runOnUiThread(() -> { if (page != null) page.evaluateJavascript(code, null); });
  }

  private void executer(ExecutorService ou, int demande, Callable<Object> travail) {
    ou.execute(() -> {
      try {
        repondre(demande, travail.call(), null);
      } catch (Exception | OutOfMemoryError e) {
        repondre(demande, null, e);
      }
    });
  }

  private Uri partager(File fichier) { return FileProvider.getUriForFile(this, getPackageName() + ".fichiers", fichier); }

  @SuppressWarnings("deprecation")
  private void demander(Intent intention, int sorte, int demande) {
    runOnUiThread(() -> {
      try {
        startActivityForResult(intention, sorte);
      } catch (RuntimeException e) {
        repondre(demande, null, e);
      }
    });
  }

  @Override
  @SuppressWarnings("deprecation")
  protected void onActivityResult(int sorte, int resultat, Intent retour) {
    super.onActivityResult(sorte, resultat, retour);
    Uri choisi = resultat == RESULT_OK && retour != null ? retour.getData() : null;
    if (sorte == IMAGE) {
      File prise = photoPrise;
      photoPrise = null;
      Uri image = choisi != null ? choisi : resultat == RESULT_OK && prise != null && prise.length() > 0 ? Uri.fromFile(prise) : null;
      executer(travaux, demandeImage, () -> {
        try {
          return image == null ? null : adresseImage(fichiers.rangerPhoto(image));
        } finally {
          if (prise != null) prise.delete();
        }
      });
    } else if (sorte == OUVRIR) {
      if (choisi == null) repondre(demandeOuvrir, null, null);
      else lire(demandeOuvrir, choisi);
    } else if (sorte == ENREGISTRER) {
      File source = aEnregistrer;
      if (choisi == null || source == null) repondre(demandeEnregistrer, null, null);
      else executer(travaux, demandeEnregistrer, () -> fichiers.copierVers(source, choisi));
    } else if (sorte == AUTORISER && getPackageManager().canRequestPackageInstalls()) {
      installer();
    }
  }

  private String adresseImage(String nom) { return SITE + "images/" + nom; }

  private void lire(int demande, Uri fichier) { executer(travaux, demande, () -> fichiers.importer(fichier)); }

  @SuppressWarnings("deprecation")
  private void installer() {
    Intent intention = new Intent(Intent.ACTION_VIEW).setDataAndType(partager(miseAJour.fichier()), "application/vnd.android.package-archive")
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    startActivity(intention);
  }

  /** Ce que la page peut demander au téléphone. Les réponses longues à venir passent par « repondre ». */
  private class Pont {
    @JavascriptInterface
    public String version() { return BuildConfig.VERSION_NAME; }

    @JavascriptInterface
    public String lire() { return fichiers.lireMatch(); }

    @JavascriptInterface
    public boolean enregistrer(String match) { return fichiers.enregistrerMatch(match); }

    @JavascriptInterface
    public void nettoyerImages() { travaux.execute(fichiers::nettoyerImages); }

    @JavascriptInterface
    public void rangerImage(int demande, String base64, String extension) {
      executer(travaux, demande, () -> adresseImage(fichiers.ranger(android.util.Base64.decode(base64, android.util.Base64.DEFAULT), extension)));
    }

    @JavascriptInterface
    public void choisirImage(int demande) {
      demandeImage = demande;
      Intent choix = Intent.createChooser(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), "Choisir une image");
      try {
        photoPrise = fichiers.nouvellePhoto();
        Uri sortie = partager(photoPrise);
        Intent appareil = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, sortie)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        appareil.setClipData(ClipData.newRawUri("", sortie));
        if (getPackageManager().hasSystemFeature("android.hardware.camera.any")) choix.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { appareil });
      } catch (IOException e) {
        photoPrise = null; // les photos déjà prises restent accessibles
      }
      demander(choix, IMAGE, demande);
    }

    /** Dit s'il y a un fichier reçu d'une autre application, à ouvrir. */
    @JavascriptInterface
    public boolean fichierEnAttente() { return recu != null; }

    @JavascriptInterface
    public void importer(int demande) {
      Uri attendu = recu;
      recu = null;
      demandeOuvrir = demande;
      if (attendu != null) Regie.this.lire(demande, attendu);
      else demander(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE), OUVRIR, demande);
    }

    /** Écrit le fichier, puis l'envoie à une autre application ou demande où le garder. */
    @JavascriptInterface
    public void exporter(int demande, String entete, String contenu, String images, String nom, boolean envoyer) {
      travaux.execute(() -> {
        try {
          File fichier = fichiers.exporter(entete, contenu, images, nom);
          if (envoyer) {
            Uri adresse = partager(fichier);
            Intent envoi = new Intent(Intent.ACTION_SEND).setType("application/octet-stream").putExtra(Intent.EXTRA_STREAM, adresse)
                .putExtra(Intent.EXTRA_SUBJECT, nom).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            envoi.setClipData(ClipData.newRawUri(nom, adresse));
            Intent choix = Intent.createChooser(envoi, "Envoyer la configuration")
                .putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] { getComponentName() });
            runOnUiThread(() -> startActivity(choix));
            repondre(demande, null, null);
          } else {
            aEnregistrer = fichier;
            demandeEnregistrer = demande;
            demander(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/octet-stream").addCategory(Intent.CATEGORY_OPENABLE)
                .putExtra(Intent.EXTRA_TITLE, nom), ENREGISTRER, demande);
          }
        } catch (Exception | OutOfMemoryError e) {
          repondre(demande, null, e);
        }
      });
    }

    @JavascriptInterface
    public void chercherMaj(int demande) { executer(reseau, demande, miseAJour::chercher); }

    @JavascriptInterface
    public void telechargerMaj(int demande) {
      executer(reseau, demande, () -> {
        miseAJour.telecharger(p -> runOnUiThread(() -> { if (page != null) page.evaluateJavascript("pont.progression(" + p + ")", null); }));
        return true;
      });
    }

    /** Android demande une fois l'autorisation d'installer depuis cette application, puis confirme chaque installation. */
    @JavascriptInterface
    public void installerMaj(int demande) {
      runOnUiThread(() -> {
        try {
          if (!miseAJour.fichier().exists()) throw new IOException("Rien à installer");
          if (getPackageManager().canRequestPackageInstalls()) installer();
          else demander(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())), AUTORISER, demande);
          repondre(demande, null, null);
        } catch (Exception e) {
          repondre(demande, null, e);
        }
      });
    }
  }
}
