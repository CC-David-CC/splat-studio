// PCUI's short arithmetic expressions, without evaluating JavaScript.
// The length limit also bounds recursion for parentheses and unary signs.
export function numericExpression(input) {
    const text = input.trim().replaceAll(',', '.');
    if (!text || text.length >= 20) return null;

    let i = 0;
    function peek() {
        while (i < text.length && /\s/.test(text[i])) i++;
        return text[i];
    }

    function operand() {
        const c = peek();
        if (c === '+' || c === '-') {
            i++;
            return (c === '-' ? -1 : 1) * operand();
        }
        if (c === '(') {
            i++;
            const value = sum();
            if (peek() !== ')') return NaN;
            i++;
            return value;
        }
        const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(text.slice(i));
        if (!number) return NaN;
        i += number[0].length;
        return Number(number[0]);
    }

    function product() {
        let value = operand();
        while (peek() === '*' || peek() === '/') {
            const operator = text[i++];
            const rhs = operand();
            if (!Number.isFinite(rhs)) return NaN;
            value = operator === '*' ? value * rhs : value / rhs;
        }
        return value;
    }

    function sum() {
        let value = product();
        while (peek() === '+' || peek() === '-') {
            const operator = text[i++];
            const rhs = product();
            value = operator === '+' ? value + rhs : value - rhs;
        }
        return value;
    }

    const value = sum();
    return i === text.length && Number.isFinite(value) ? value : null;
}
