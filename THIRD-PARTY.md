# Third-party software

Blocks is an independent program inspired by [Code::Blocks](https://www.codeblocks.org) (GPL-3.0).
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
| [Figtree](https://github.com/erikdkennedy/figtree), [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | fonts | OFL-1.1 |

Changes to w64devkit: tools not needed for C and C++ were left out, and a manifest declaring UTF-8 support was added
to the programs that lacked one (such as `as`, `ld` and `gdb`), which removes their original digital signature.
The exact steps are in `scripts/fetch-tools.mjs`.
