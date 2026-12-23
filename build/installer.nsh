# The old version could not be removed (a file in use) and has been put back. The standard script shows a message here
# even in a silent update, where nobody can close it. The waiting program (update.ts) then starts the old one again.
!macro customUnInstallCheck
  ${if} ${Errors}
    DetailPrint "Uninstall was not successful. Not able to launch uninstaller!"
  ${elseif} $R0 != 0
    ${ifNot} ${Silent}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0"
    ${endif}
    SetErrorLevel 2
    Quit
  ${endif}
!macroend
