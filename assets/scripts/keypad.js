export function appendDigit(value, digit) {
    const negative = value.startsWith('-');
    const digits = value.replace('-', '').replace(/^0+(?=\d)/, '');
    if (!digits || digits === '0') {
        if (digit === '0') {
            return '0';
        }
        return negative ? `-${digit}` : digit;
    }
    return `${negative ? '-' : ''}${digits}${digit}`;
}

export function toggleSign(value) {
    if (value === '-') {
        return '';
    }
    return value.startsWith('-') ? value.slice(1) : `-${value}`;
}

export class NumericKeypad {
    constructor(container, display, playerLabel) {
        this.container = container;
        this.display = display;
        this.playerLabel = playerLabel;
        this.activeInput = null;
        this.container.addEventListener('click', event => this.handleClick(event));
        this.container.querySelector('[data-keypad-done]').addEventListener('click', () => this.hide(true));
    }

    attach(input, playerName) {
        this.activeInput = input;
        this.playerLabel.textContent = playerName;
        this.container.hidden = false;
        document.body.classList.add('keypad-open');
        this.updateDisplay();
    }

    hide(blur = false) {
        const input = this.activeInput;
        this.container.hidden = true;
        document.body.classList.remove('keypad-open');
        this.activeInput = null;
        if (blur && input) {
            input.blur();
        }
    }

    updateDisplay() {
        this.display.textContent = this.activeInput?.value || '0';
    }

    handleClick(event) {
        const button = event.target.closest('[data-key]');
        if (!button || !this.activeInput) {
            return;
        }

        const key = button.dataset.key;
        let value = this.activeInput.value;
        if (/^\d$/.test(key)) {
            value = appendDigit(value, key);
        } else if (key === 'sign') {
            value = toggleSign(value);
        } else if (key === 'backspace') {
            value = value.slice(0, -1);
        } else {
            return;
        }

        this.activeInput.value = value;
        this.activeInput.dispatchEvent(new Event('input', { bubbles: true }));
        this.updateDisplay();
    }
}
