# Third-party software

CePlus is an independent program inspired by [Code::Blocks](https://www.codeblocks.org) (GPL-3.0).
Its behaviour, shortcuts, project format and default project template follow Code::Blocks 25.03.
The test folder contains three unmodified project and workspace files from the Code::Blocks sources.

| Component | Used for | Licence |
|---|---|---|
| [Electron](https://www.electronjs.org) | application window | MIT |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | text editor | MIT |
| [xterm.js](https://xtermjs.org), [node-pty](https://github.com/microsoft/node-pty) | console | MIT |
| [React](https://react.dev), [zustand](https://github.com/pmndrs/zustand), [xmldom](https://github.com/xmldom/xmldom) | interface, data | MIT |
| [clangd](https://clangd.llvm.org) 23.1.0 | hints, live errors, formatting | Apache-2.0 with LLVM exception |
| [w64devkit](https://github.com/skeeto/w64devkit) 2.12.1 (Windows only) | GCC compiler and GDB debugger, run as separate programs | GPL-3.0 with runtime exception and others; sources are published with each w64devkit release |
| [IntelliJ Platform icons](https://github.com/JetBrains/intellij-community) © JetBrains s.r.o. | most icons, converted to one file (`src/renderer/src/ui/icons.ts`) | Apache-2.0 |
| [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons) | three icons: sun, moon, console | MIT |
| [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | code font | OFL-1.1 |

The w64devkit programs are unmodified. Tools that are not needed for C and C++ were left out (see `scripts/fetch-tools.mjs`).
