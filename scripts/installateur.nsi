Unicode true
!include MUI2.nsh
!define NOM "Étoiles du match"
!define EXE "etoiles-du-match.exe"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\EtoilesDuMatch"

Name "${NOM}"
OutFile "..\dist\Etoiles-du-match-Installation.exe"
; Installation pour l'utilisateur seul : aucun droit administrateur requis.
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\EtoilesDuMatch"
SetCompressor zlib
BrandingText "${NOM}"
VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation de ${NOM}"
VIAddVersionKey /LANG=1036 "FileVersion" "1.0.0"
VIAddVersionKey /LANG=1036 "LegalCopyright" ""

!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

; Un exécutable en cours d'utilisation ne peut pas être ouvert en écriture.
!macro VERIFIER_FERMETURE
  verifier:
  IfFileExists "$INSTDIR\${EXE}" 0 libre
  ClearErrors
  FileOpen $0 "$INSTDIR\${EXE}" a
  IfErrors 0 fermer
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
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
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
SectionEnd
