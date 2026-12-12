import { runCommands } from './cli-core.mjs';

// Let Node drain the terminal streams before exiting.
process.exitCode = await runCommands(process.argv.slice(2));
