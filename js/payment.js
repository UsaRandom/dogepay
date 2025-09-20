// js/payment.js
const crypto = window.crypto || window.msCrypto;

class Base58Encoding {
    static async getCheckSum(data) {
        const sha256 = async (input) => {
            const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(input));
            return new Uint8Array(hash);
        };
        const hash1 = await sha256(data);
        const hash2 = await sha256(hash1);
        return hash2.slice(0, 4);
    }
    static async addCheckSum(data) {
        const checkSum = await Base58Encoding.getCheckSum(data);
        return new Uint8Array([...data, ...checkSum]);
    }
    static encode(data) {
        let intData = BigInt(0);
        for (let i = 0; i < data.length; i++) {
            intData = intData * 256n + BigInt(data[i]);
        }
        let result = '';
        while (intData > 0n) {
            const remainder = Number(intData % 58n);
            intData = intData / 58n;
            result = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"[remainder] + result;
        }
        for (let i = 0; i < data.length && data[i] === 0; i++) {
            result = '1' + result;
        }
        return result;
    }
    static async encodeWithCheckSum(data) {
        const dataWithCheckSum = await Base58Encoding.addCheckSum(data);
        return Base58Encoding.encode(dataWithCheckSum);
    }
    static decode(s) {
        let intData = BigInt(0);
        for (let i = 0; i < s.length; i++) {
            const digit = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz".indexOf(s[i]);
            if (digit < 0) throw new Error(`Invalid Base58 character '${s[i]}' at position ${i}`);
            intData = intData * 58n + BigInt(digit);
        }
        let leadingZeroCount = 0;
        for (let i = 0; i < s.length && s[i] === '1'; i++) {
            leadingZeroCount++;
        }
        let result = new Uint8Array(leadingZeroCount + (s.length - leadingZeroCount) * 733 / 1000 + 1);
        let byteIndex = result.length - 1;
        while (intData > 0n) {
            result[byteIndex] = Number(intData % 256n);
            intData = intData / 256n;
            byteIndex--;
        }
        for (let i = 0; i < leadingZeroCount; i++) {
            result[i] = 0;
        }
        const start = result.findIndex(byte => byte !== 0);
        return result.slice(start);
    }
}

function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

async function validateAddress(address) {
    if (!address || !address.startsWith('D') || address.length !== 34) return false;
    try {
        const decoded = Base58Encoding.decode(address);
        if (decoded.length !== 25 || decoded[0] !== 0x1E) return false;
        const payload = decoded.slice(0, -4);
        const checksum = decoded.slice(-4);
        const computed = await Base58Encoding.getCheckSum(payload);
        return arraysEqual(computed, checksum);
    } catch (e) {
        return false;
    }
}

function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
}

const addr = getQueryParam('address');
const msg = getQueryParam('msg');

const paymentMessageEl = document.getElementById('payment-message');
const qrContainer = document.getElementById('qr-container');
const qrSection = document.querySelector('.qr-section');
const addressTextEl = document.getElementById('address-text');
const copyBtn = document.getElementById('copy-btn');
const statusMessageEl = document.getElementById('status-message');
const statusTextEl = document.getElementById('status-text');

function showStatus(message, type) {
    statusTextEl.textContent = message;
    statusMessageEl.className = `status-message ${type}`;
    statusMessageEl.classList.remove('hidden');
}

if (!addr || !msg) {
    window.location.href = 'index.html';
} else {
    (async () => {
        const isValid = await validateAddress(addr);
        if (!isValid) {
            showStatus('The address isn\'t a valid Dogecoin address.', 'error');
            paymentMessageEl.textContent = 'Invalid Payment Request';
            if (qrSection) {
                qrSection.style.display = 'none';
            }
            return;
        }

        paymentMessageEl.textContent = msg;
        addressTextEl.textContent = addr;
        copyBtn.disabled = false;

        // Generate QR
        new QRCode(qrContainer, {
            text: "dogecoin:"+addr,
            width: 200,
            height: 200,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });

        // Remove placeholder
        const placeholder = qrContainer.querySelector('.qr-placeholder');
        if (placeholder) {
            qrContainer.removeChild(placeholder);
        }

    })();
}

copyBtn.addEventListener('click', async function() {
    if (!addr) return;

    try {
        await navigator.clipboard.writeText(addr);
        showStatus('Address copied to clipboard! Much thanks!', 'success');
    } catch (err) {
        // Fallback
        const textArea = document.createElement('textarea');
        textArea.value = addr;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            showStatus('Address copied to clipboard! Much thanks!', 'success');
        } catch (fallbackErr) {
            showStatus('Failed to copy. Please copy manually: ' + addr, 'warning');
        }
        document.body.removeChild(textArea);
    }
});