; leedirect.iss: Inno Setup script for leedirect's Windows installer. A per-user install that
; needs no admin rights. Built by tools\build.ps1, which passes AppVersion. Paths below are
; relative to the repository root.
;
; - Copies the extension to %LOCALAPPDATA%\Programs\leedirect\extension, where the browser
;   loads it from.
; - Browsers do not let installers switch extensions on, so the last pages show the three
;   clicks left to do, copy the folder path, and can open the browser's Extensions page.
;   Brave is used if installed, otherwise Chrome, otherwise Edge.
; - Uninstall removes everything it installed, after reminding you to remove leedirect in
;   the browser too.
; - Installed files all get one fixed date, so the installer says nothing about when or
;   where it was built.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

#define AppName "leedirect"
#define AppUrl "https://github.com/sudo-csmith/leedirect"

[Setup]
AppId={{0551AC5E-5B4E-48CF-B353-FCD41198994F}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisherURL={#AppUrl}
AppSupportURL={#AppUrl}/issues
AppUpdatesURL={#AppUrl}/releases
DefaultDirName={localappdata}\Programs\leedirect
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableWelcomePage=no
PrivilegesRequired=lowest
SourceDir=..
OutputDir=dist
OutputBaseFilename=leedirect-{#AppVersion}-setup
LicenseFile=LICENSE
SetupIconFile=installer\leedirect.ico
UninstallDisplayIcon={app}\leedirect.ico
UninstallDisplayName={#AppName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
TimeStampsInUTC=yes
TouchDate=2026-01-01
TouchTime=00:00
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}
VersionInfoDescription={#AppName} Setup
VersionInfoCopyright=Copyright (c) 2026 sudo-csmith

[Messages]
WelcomeLabel2=This will install [name/ver] for your Windows user account.%n%nleedirect is a browser extension for Brave, Chrome and Edge. When you open a site's feed, it redirects you to that site's creator page instead.%n%nIt is unofficial: it is not made by, affiliated with or endorsed by any site it works with. It is free software under the MIT License and comes with no warranty.

[Files]
Source: "extension\*"; DestDir: "{app}\extension"; Flags: ignoreversion recursesubdirs touch
Source: "LICENSE"; DestDir: "{app}"; DestName: "LICENSE.txt"; Flags: ignoreversion touch
Source: "installer\leedirect.ico"; DestDir: "{app}"; Flags: ignoreversion touch

[InstallDelete]
; Start each install from a clean copy, so files removed in a newer version do not linger.
Type: filesandordirs; Name: "{app}\extension"

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Run]
Filename: "{code:BrowserExe}"; Parameters: "{code:BrowserPage}"; Description: "{code:OpenLabel}"; Flags: nowait postinstall skipifsilent; Check: HasBrowser

[Code]
var
  BrowserPath, BrowserName, BrowserScheme: String;
  Updating: Boolean;
  StepsPage: TWizardPage;
  PathEdit: TNewEdit;

{ Remembers the first browser found among the usual install places. }
procedure Consider(const Path, Name, Scheme: String);
begin
  if (BrowserPath = '') and FileExists(Path) then
  begin
    BrowserPath := Path;
    BrowserName := Name;
    BrowserScheme := Scheme;
  end;
end;

procedure FindBrowser();
begin
  if IsWin64 then
    Consider(ExpandConstant('{commonpf64}\BraveSoftware\Brave-Browser\Application\brave.exe'), 'Brave', 'brave');
  Consider(ExpandConstant('{commonpf32}\BraveSoftware\Brave-Browser\Application\brave.exe'), 'Brave', 'brave');
  Consider(ExpandConstant('{localappdata}\BraveSoftware\Brave-Browser\Application\brave.exe'), 'Brave', 'brave');
  if IsWin64 then
    Consider(ExpandConstant('{commonpf64}\Google\Chrome\Application\chrome.exe'), 'Chrome', 'chrome');
  Consider(ExpandConstant('{commonpf32}\Google\Chrome\Application\chrome.exe'), 'Chrome', 'chrome');
  Consider(ExpandConstant('{localappdata}\Google\Chrome\Application\chrome.exe'), 'Chrome', 'chrome');
  Consider(ExpandConstant('{commonpf32}\Microsoft\Edge\Application\msedge.exe'), 'Edge', 'edge');
  if IsWin64 then
    Consider(ExpandConstant('{commonpf64}\Microsoft\Edge\Application\msedge.exe'), 'Edge', 'edge');
  if BrowserPath = '' then
  begin
    BrowserName := 'your browser';
    BrowserScheme := 'brave';
  end;
end;

function HasBrowser(): Boolean;
begin
  Result := BrowserPath <> '';
end;

function BrowserExe(Param: String): String;
begin
  Result := BrowserPath;
end;

function BrowserPage(Param: String): String;
begin
  Result := BrowserScheme + '://extensions';
end;

function OpenLabel(Param: String): String;
begin
  Result := 'Open ' + BrowserName + '''s Extensions page';
end;

function ExtensionFolder(): String;
begin
  Result := ExpandConstant('{app}\extension');
end;

{ Puts the folder path on the clipboard, ready to paste into the browser's folder box. }
procedure CopyPath();
var
  Path: String;
  ResultCode: Integer;
begin
  Path := ExtensionFolder();
  StringChangeEx(Path, '''', '''''', True);
  Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    '-NoProfile -NonInteractive -Command "Set-Clipboard -Value ''' + Path + '''"',
    '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;

procedure CopyClick(Sender: TObject);
begin
  CopyPath();
  MsgBox('Copied. Paste it with Ctrl+V.', mbInformation, MB_OK);
end;

procedure InitializeWizard();
var
  Steps, Hint: TNewStaticText;
  CopyButton: TNewButton;
begin
  FindBrowser();
  Updating := FileExists(ExpandConstant('{localappdata}\Programs\leedirect\extension\manifest.json'));

  StepsPage := CreateCustomPage(wpInstalling, 'One last step in ' + BrowserName,
    'Browsers only let you switch extensions on yourself. It takes three clicks.');

  Steps := TNewStaticText.Create(StepsPage);
  Steps.Parent := StepsPage.Surface;
  Steps.AutoSize := False;
  Steps.WordWrap := True;
  Steps.Width := StepsPage.SurfaceWidth;
  Steps.Height := ScaleY(120);
  if Updating then
    Steps.Caption :=
      'leedirect is updated.' + #13#10#13#10 +
      'If it is already switched on in ' + BrowserName + ', open the Extensions page and press the reload ' +
      'arrow on leedirect''s card, or just restart ' + BrowserName + '.' + #13#10#13#10 +
      'If it is not switched on yet: turn on Developer mode (top right of the Extensions page), click ' +
      'Load unpacked, paste the folder below into the Folder box (Ctrl+V) and click Select Folder.'
  else
    Steps.Caption :=
      'After you click Finish, ' + BrowserName + ' opens its Extensions page. There:' + #13#10#13#10 +
      '1.  Turn on Developer mode (top right).' + #13#10 +
      '2.  Click Load unpacked.' + #13#10 +
      '3.  Paste the folder below into the Folder box (Ctrl+V) and click Select Folder.' + #13#10#13#10 +
      'The folder is already copied for you:';

  PathEdit := TNewEdit.Create(StepsPage);
  PathEdit.Parent := StepsPage.Surface;
  PathEdit.Top := Steps.Top + Steps.Height + ScaleY(8);
  PathEdit.Width := StepsPage.SurfaceWidth - ScaleX(90);
  PathEdit.ReadOnly := True;

  CopyButton := TNewButton.Create(StepsPage);
  CopyButton.Parent := StepsPage.Surface;
  CopyButton.Caption := 'Copy';
  CopyButton.Left := PathEdit.Width + ScaleX(10);
  CopyButton.Top := PathEdit.Top - ScaleY(1);
  CopyButton.Width := ScaleX(80);
  CopyButton.Height := PathEdit.Height + ScaleY(2);
  CopyButton.OnClick := @CopyClick;

  Hint := TNewStaticText.Create(StepsPage);
  Hint.Parent := StepsPage.Surface;
  Hint.AutoSize := False;
  Hint.WordWrap := True;
  Hint.Width := StepsPage.SurfaceWidth;
  Hint.Height := ScaleY(60);
  Hint.Top := PathEdit.Top + PathEdit.Height + ScaleY(14);
  Hint.Caption := 'If the Extensions page does not open, type ' + BrowserScheme + '://extensions in ' +
    BrowserName + '''s address bar. Then a settings tab opens: press "allow tiktok.com" there to start.';
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = StepsPage.ID then
  begin
    PathEdit.Text := ExtensionFolder();
    CopyPath();
  end;
end;

{ Uninstalling only removes files. The browser keeps its own copy of the rules until
  leedirect is removed there, so say so first. }
function InitializeUninstall(): Boolean;
begin
  Result := True;
  if not UninstallSilent() then
    Result := MsgBox('This removes leedirect''s files from this PC.' + #13#10#13#10 +
      'Also remove it from your browser: open its Extensions page (for example brave://extensions) and ' +
      'press Remove on leedirect''s card. That also deletes your rules, which the browser keeps.' + #13#10#13#10 +
      'Continue uninstalling?', mbConfirmation, MB_YESNO) = IDYES;
end;
