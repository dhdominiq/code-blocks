# The old version could not be removed (a file in use) and has been put back. The standard script shows a message here
# even in a silent update, where nobody can close it; instead the old program starts again.
!macro customUnInstallCheck
  ${if} ${Errors}
    DetailPrint "Uninstall was not successful. Not able to launch uninstaller!"
  ${elseif} $R0 != 0
    ${if} ${isForceRun}
      Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
    ${elseifNot} ${Silent}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0"
    ${endif}
    SetErrorLevel 2
    Quit
  ${endif}
!macroend
