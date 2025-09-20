// js/index.js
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

async function showStatus(message, type) {
    const statusEl = document.getElementById('status-message');
    const textEl = document.getElementById('status-text');
    textEl.textContent = message;
    statusEl.className = `status-message ${type}`;
    statusEl.classList.remove('hidden');
}

document.getElementById('creator-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const addr = document.getElementById('address').value.trim();
    const msg = document.getElementById('msg').value.trim();
    const btn = document.getElementById('create-btn');

    if (!addr) {
        showStatus('Please enter a Dogecoin address!', 'error');
        return;
    }
    if (!msg) {
        showStatus('Please enter a message!', 'error');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Validating...';

    const isValid = await validateAddress(addr);
    if (!isValid) {
        showStatus('Invalid Dogecoin address! Please check it starts with D and is valid.', 'error');
        btn.disabled = false;
        btn.textContent = 'Create Payment Page';
        return;
    }

    showStatus('Address validated! Redirecting...', 'success');

    const params = new URLSearchParams({ address: addr, msg: msg });
    setTimeout(() => {
        window.location.href = 'payment.html?' + params.toString();
    }, 1000);
});