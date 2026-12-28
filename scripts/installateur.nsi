Unicode true
!include MUI2.nsh
!include FileFunc.nsh
; Fournie par « npm run windows », depuis package.json.
!define VERSION "$%npm_package_version%"
!define NOM "Étoiles du match"
!define EXE "etoiles-du-match.exe"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\EtoilesDuMatch"
; L'adresse « etoiles-du-match: » ouvre le logiciel depuis une page web, par exemple l'onglet d'Improjector.
!define ADRESSE "Software\Classes\etoiles-du-match"

Name "${NOM}"
OutFile "..\dist\Etoiles-du-match-Installation.exe"
; Installation pour l'utilisateur seul : aucun droit administrateur requis.
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\EtoilesDuMatch"
; Plus long à fabriquer, mais bien plus léger à télécharger.
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "${NOM}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation de ${NOM}"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" ""

!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_PAGE_CUSTOMFUNCTION_PRE SauterFin
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

; /MAJ : lancé par le logiciel lui-même, qui se ferme pendant ce temps.
Var Maj
Var Essais
Function .onInit
  StrCpy $Maj 0
  StrCpy $Essais 0
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/MAJ" $R1
  IfErrors +2
  StrCpy $Maj 1
FunctionEnd
Function SauterFin
  StrCmp $Maj 1 0 +2
  Abort
FunctionEnd
Function .onInstSuccess
  StrCmp $Maj 1 0 +2
  Exec '"$INSTDIR\${EXE}"'
FunctionEnd

; Un exécutable en cours d'utilisation ne peut pas être ouvert en écriture.
!macro VERIFIER_FERMETURE
  verifier:
  IfFileExists "$INSTDIR\${EXE}" 0 libre
  ClearErrors
  FileOpen $0 "$INSTDIR\${EXE}" a
  IfErrors 0 fermer
  ; Pendant une mise à jour, laisser au logiciel jusqu'à 30 s pour se fermer.
  StrCmp $Maj 1 0 demander
  IntCmp $Essais 60 demander 0 demander
  IntOp $Essais $Essais + 1
  Sleep 500
  Goto verifier
  demander:
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Fermez ${NOM}, puis réessayez." /SD IDCANCEL IDRETRY verifier
  Abort
  fermer:
  FileClose $0
  libre:
!macroend

Section
  !insertmacro VERIFIER_FERMETURE
  SetOutPath "$INSTDIR"
  File /r "..\dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateShortcut "$SMPROGRAMS\${NOM}.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$DESKTOP\${NOM}.lnk" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLE}" "DisplayName" "${NOM}"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
  WriteRegStr HKCU "${ADRESSE}" "" "URL:${NOM}"
  WriteRegStr HKCU "${ADRESSE}" "URL Protocol" ""
  WriteRegStr HKCU "${ADRESSE}\DefaultIcon" "" "$INSTDIR\${EXE}"
  ; Sans « %1 » : l'adresse demandée par la page n'est pas transmise au logiciel.
  WriteRegStr HKCU "${ADRESSE}\shell\open\command" "" '"$INSTDIR\${EXE}"'
SectionEnd

; Les matchs, équipes et thèmes restent dans le profil de l'utilisateur.
; Seuls les fichiers installés par le logiciel sont retirés.
Section "Uninstall"
  !insertmacro VERIFIER_FERMETURE
  Delete "$SMPROGRAMS\${NOM}.lnk"
  Delete "$DESKTOP\${NOM}.lnk"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\LICENSE*"
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\Desinstaller.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${CLE}"
  DeleteRegKey HKCU "${ADRESSE}"
SectionEnd
