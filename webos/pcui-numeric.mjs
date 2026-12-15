import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// PCUI 6.2.0 uses Function() even for a single typed digit. Substitute only
// the string conversion, before Rollup bundles direct and nested inputs.
// Keep PCUI's existing clamping, precision, change events and history.
export function pcuiNumeric(pcuiDir) {
    const file = path.join(pcuiDir, 'dist/module/src/components/NumericInput/index.mjs');
    const parser = path.relative(path.dirname(file), 'webos/numeric-expression.mjs').split(path.sep).join('/');
    return {
        name: 'pcui-numeric',
        load(id) {
            if (id !== file) return null;
            const code = readFileSync(file, 'utf8');
            if (
                createHash('sha256').update(code).digest('hex') !==
                'cc7d08b1eb00aeff3930e832cb81257cfcfa4eff5eac238ee166625f0b52be9d'
            ) {
                this.error('Review NumericInput parsing before updating PCUI');
            }
            const start = code.indexOf('// check for 0');
            const end = code.indexOf('\n            }', start);
            return (
                `import { numericExpression } from '${parser}';\n` +
                code.slice(0, start) +
                `if (this._allowNull && !input.trim()) return null;
                input = numericExpression(input);
                if (input === null) return this._oldValue ?? (this._allowNull ? null : 0);` +
                code.slice(end)
            );
        },
        buildEnd(error) {
            if (!error && !this.getModuleInfo(file)) this.error('PCUI NumericInput module was not loaded');
        }
    };
}
