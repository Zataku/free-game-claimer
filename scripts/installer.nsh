; Extra uninstall step, included by electron-builder.
!macro customUnInstall
  ; Updating runs the old uninstaller too, and must not turn "Start with Windows" off.
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP_ID}"
  ${endIf}
!macroend
