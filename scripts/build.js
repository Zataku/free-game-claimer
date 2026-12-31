// Builds one-click installers into release/. Usage: npm run build [-- share|personal]
// The two editions have different names, so Windows keeps their saved games apart.
// Neither one contains anybody's games: those live in each person's own app data folder.
const { build, Platform, Arch } = require('electron-builder');

const EDITIONS = {
  share: { name: 'free-game-claimer', productName: 'Free Game Claimer' },
  personal: { name: 'free-game-claimer-personal', productName: 'Free Game Claimer Personal' },
};

async function main() {
  const only = process.argv[2];
  if (only && !EDITIONS[only]) throw new Error(`Unknown edition "${only}". Use: ${Object.keys(EDITIONS).join(', ')}`);
  for (const [id, edition] of Object.entries(EDITIONS)) {
    if (only && only !== id) continue;
    await build({
      targets: Platform.WINDOWS.createTarget('nsis', Arch.x64),
      publish: 'never',
      config: {
        appId: `local.${edition.name}`,
        productName: edition.productName,
        extraMetadata: edition,
        directories: { output: `release/${id}` },
        files: ['src/**/*', 'package.json'],
        electronLanguages: ['en-US'],
        win: { icon: 'src/ui/icon.ico' },
        // Installed once, so the app doesn't have to unpack itself on every start.
        nsis: {
          oneClick: true,
          perMachine: false,
          createDesktopShortcut: true,
          differentialPackage: false,
          deleteAppDataOnUninstall: false,
          include: 'scripts/installer.nsh',
          artifactName: `${edition.productName} Setup.exe`,
        },
      },
    });
  }
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
