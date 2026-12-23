/** 6-character booking number. Bookings from before numbers existed show the end of their ID until migrated. */
export const bookingNo = (visit) => visit?.bookingNumber || String(visit?._id || '').slice(-6).toUpperCase();
