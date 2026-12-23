const crypto = require('crypto');

// 6 characters, without the ones people mix up when reading aloud or typing (0/O, 1/I/L)
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const randomNumber = () => Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

/** A booking number no other booking has. `isTaken(number)` checks the database. */
async function newBookingNumber(isTaken) {
  for (let i = 0; i < 20; i += 1) {
    const number = randomNumber();
    if (!(await isTaken(number))) return number;
  }
  throw new Error('Could not create a booking number.');
}

module.exports = { newBookingNumber };
