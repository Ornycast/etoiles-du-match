Unicode true
; Petit programme qui télécharge l'installateur complet de la dernière version publiée, puis le lance.
; Il ne contient aucun numéro de version du logiciel : le même fichier reste valable d'une version à l'autre.
!include MUI2.nsh
!addplugindir /x86-unicode "nsis"
!define NOM "Étoiles du match"
!define ADRESSE "https://github.com/Ornycast/etoiles-du-match/releases/latest/download/Etoiles-du-match-Installation.exe"

Name "${NOM}"
OutFile "..\dist\Etoiles-du-match-Installation-legere.exe"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${NOM}"
AutoCloseWindow true
ShowInstDetails nevershow
VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Téléchargement et installation de ${NOM}"
VIAddVersionKey /LANG=1036 "FileVersion" "1.0.0"
VIAddVersionKey /LANG=1036 "LegalCopyright" ""

!define MUI_ICON "..\build\icon.ico"
!define MUI_PAGE_HEADER_TEXT "Téléchargement de la dernière version"
!define MUI_PAGE_HEADER_SUBTEXT "Environ 150 Mo. L'installation commence ensuite toute seule."
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

Section
  InitPluginsDir
  StrCpy $1 "$PLUGINSDIR\Etoiles-du-match-Installation.exe"
  telecharger:
  Delete "$1"
  ; Des étiquettes, pas de sauts relatifs : un appel d'extension compte pour plusieurs instructions.
  IfSilent 0 visible
  inetc::get /SILENT /CONNECTTIMEOUT 30 /RECEIVETIMEOUT 60 "${ADRESSE}" "$1" /END
  Goto recu
  visible:
  inetc::get /CONNECTTIMEOUT 30 /RECEIVETIMEOUT 60 /TRANSLATE "Téléchargement de %s" "Connexion…" "seconde" "minute" "heure" "s" "%d ko (%d %%) sur %d ko à %d,%01d ko/s" " (encore %d %s%s)" "${ADRESSE}" "$1" /END
  recu:
  Pop $0
  StrCmp $0 "OK" installer
  StrCmp $0 "Cancelled" abandonner
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Le téléchargement n'a pas abouti. Vérifiez votre connexion à Internet, puis réessayez." /SD IDCANCEL IDRETRY telecharger
  abandonner:
  SetErrorLevel 2
  Abort "Rien n'a été installé."

  installer:
  IfSilent silencieux
  HideWindow
  ClearErrors
  ExecWait '"$1"' $0
  Goto fin
  silencieux:
  ClearErrors
  ExecWait '"$1" /S' $0
  fin:
  IfErrors 0 +2
  StrCpy $0 2
  SetErrorLevel $0
SectionEnd
