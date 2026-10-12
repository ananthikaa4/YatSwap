/**
 * Journey service - turns a PNR provider result (or manual form input)
 * into Journey document fields. Shared by the controller and the seed
 * script so both build journeys in exactly the same way.
 */
'use strict';

const { sha256 } = require('../utils/privacy');
const { toDateOnly } = require('../utils/date');
const { berthTypeFor } = require('../utils/berth');

/**
 * Map a PnrResult onto Journey fields.
 * @param {import('./pnr/PnrProvider').PnrResult} ticket
 * @param {number} [passengerIndex=0] which passenger on the PNR
 */
function journeyFieldsFromTicket(ticket, passengerIndex = 0) {
  const p = ticket.passengers[passengerIndex] || ticket.passengers[0];
  return {
    pnrHash: sha256(ticket.pnr),
    pnrLast4: ticket.pnr.slice(-4),
    passengerIndex: ticket.passengers[passengerIndex] ? passengerIndex : 0,
    source: 'pnr',
    trainNo: ticket.trainNo,
    trainName: ticket.trainName,
    journeyDate: toDateOnly(ticket.journeyDate),
    travelClass: ticket.travelClass,
    coach: p.coach,
    berthNo: p.berthNo,
    berthType: p.berthType || berthTypeFor(ticket.travelClass, p.berthNo),
    fromStn: ticket.fromStn,
    toStn: ticket.toStn,
    departureTime: ticket.departureTime || undefined,
    bookingStatus: p.status || ticket.bookingStatus || 'CNF',
    passengerName: p.name,
  };
}

/**
 * Identity key for a manual (no-PNR) journey: the seat itself.
 * Stored in `pnrHash` so the unique index { pnrHash, passengerIndex } keeps
 * one seat to one account. Defined here so create AND update derive it the
 * same way - an update that moves the berth must recompute it, or the index
 * would stop protecting the new seat.
 */
const manualSeatHash = ({ trainNo, journeyDate, coach, berthNo }) =>
  sha256(
    `manual:${trainNo}:${toDateOnly(journeyDate).toISOString()}:${String(coach).toUpperCase()}:${Number(berthNo)}`
  );

/**
 * Map a manual form body onto Journey fields.
 * Manual journeys have no PNR, so we hash a synthetic key built from the
 * berth itself - this still stops a user adding the same seat twice.
 */
function journeyFieldsFromManual(body) {
  const travelClass = body.travelClass;
  const berthNo = Number(body.berthNo);
  const coach = String(body.coach).toUpperCase();
  const journeyDate = toDateOnly(body.journeyDate);

  return {
    pnrHash: manualSeatHash({ trainNo: body.trainNo, journeyDate, coach, berthNo }),
    passengerIndex: 0,
    source: 'manual',
    trainNo: body.trainNo,
    trainName: body.trainName,
    journeyDate,
    travelClass,
    coach,
    berthNo,
    // Trust geometry over user input: the berth number decides the type.
    berthType: berthTypeFor(travelClass, berthNo),
    fromStn: String(body.fromStn).toUpperCase(),
    toStn: String(body.toStn).toUpperCase(),
    departureTime: body.departureTime || undefined,
    bookingStatus: body.bookingStatus || 'CNF',
    passengerName: body.passengerName || undefined,
    ticketImageUrl: body.ticketImageUrl || '',
  };
}

module.exports = { journeyFieldsFromTicket, journeyFieldsFromManual, manualSeatHash };
