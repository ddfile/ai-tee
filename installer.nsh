!ifndef BUILD_UNINSTALLER
!include nsDialogs.nsh
!include FileFunc.nsh

Var DesktopShortcutCheckbox
Var DesktopShortcutState

LangString DesktopShortcutLabel 1033 "Create a desktop shortcut"
LangString DesktopShortcutLabel 1031 "Desktopverknüpfung erstellen"
LangString DesktopShortcutLabel 1049 "Создать ярлык на рабочем столе"
LangString DesktopShortcutLabel 2052 "创建桌面快捷方式"

!macro customPageAfterChangeDir
  Page custom DesktopShortcutPage ReadDesktopShortcutPage
!macroend

!macro customInit
  ${GetParameters} $R8
  ${GetOptions} $R8 "--updated" $R9
  ${IfNot} ${Errors}
    SetSilent silent
  ${EndIf}
!macroend

Function DesktopShortcutPage
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateCheckbox} 0 8u 100% 14u "$(DesktopShortcutLabel)"
  Pop $DesktopShortcutCheckbox
  ${If} $DesktopShortcutState != "0"
    ${NSD_Check} $DesktopShortcutCheckbox
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Function ReadDesktopShortcutPage
  ${NSD_GetState} $DesktopShortcutCheckbox $DesktopShortcutState
FunctionEnd

!macro customInstall
  ${If} $DesktopShortcutState == "0"
    Delete "$newDesktopLink"
  ${EndIf}
!macroend
!endif
