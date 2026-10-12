/**
 * Reference data for the mock PNR provider and the seed script.
 *
 * These are real train numbers/names and real station codes, which makes the
 * demo believable without calling any external API.
 */
'use strict';

const TRAINS = [
  {
    trainNo: '12951',
    trainName: 'Mumbai Rajdhani Express',
    fromStn: 'MMCT',
    toStn: 'NDLS',
    departureTime: '17:00',
    classes: ['3A', '2A', '1A'],
  },
  {
    trainNo: '12627',
    trainName: 'Karnataka Express',
    fromStn: 'SBC',
    toStn: 'NDLS',
    departureTime: '19:20',
    classes: ['SL', '3A', '2A'],
  },
  {
    trainNo: '12623',
    trainName: 'Chennai Mail',
    fromStn: 'MAS',
    toStn: 'TVC',
    departureTime: '19:45',
    classes: ['SL', '3A', '2A'],
  },
  {
    trainNo: '12841',
    trainName: 'Coromandel Express',
    fromStn: 'HWH',
    toStn: 'MAS',
    departureTime: '14:50',
    classes: ['SL', '3A', '2A'],
  },
  {
    trainNo: '12002',
    trainName: 'Bhopal Shatabdi Express',
    fromStn: 'NDLS',
    toStn: 'BPL',
    departureTime: '06:00',
    classes: ['CC'],
  },
  {
    trainNo: '12133',
    trainName: 'Mangaluru Express',
    fromStn: 'CSMT',
    toStn: 'MAJN',
    departureTime: '22:45',
    classes: ['SL', '3A', '2A'],
  },
  {
    trainNo: '12864',
    trainName: 'Howrah SMVB Express',
    fromStn: 'HWH',
    toStn: 'SMVB',
    departureTime: '20:30',
    classes: ['SL', '3A'],
  },
  {
    trainNo: '12802',
    trainName: 'Purushottam Express',
    fromStn: 'PURI',
    toStn: 'NDLS',
    departureTime: '21:35',
    classes: ['SL', '3A', '2A'],
  },
  {
    trainNo: '12615',
    trainName: 'Grand Trunk Express',
    fromStn: 'MAS',
    toStn: 'NDLS',
    departureTime: '19:15',
    classes: ['SL', '3A', '2A'],
  },
  {
    trainNo: '12009',
    trainName: 'Shatabdi Express',
    fromStn: 'MMCT',
    toStn: 'ADI',
    departureTime: '06:25',
    classes: ['CC', '2S'],
  },
];

/** Station code -> display name, used for nicer labels in the UI. */
const STATIONS = {
  MMCT: 'Mumbai Central',
  CSMT: 'Chhatrapati Shivaji Maharaj Terminus',
  NDLS: 'New Delhi',
  SBC: 'KSR Bengaluru',
  SMVB: 'SMVT Bengaluru',
  MAS: 'MGR Chennai Central',
  TVC: 'Thiruvananthapuram Central',
  HWH: 'Howrah Junction',
  BPL: 'Bhopal Junction',
  MAJN: 'Mangaluru Junction',
  PURI: 'Puri',
  ADI: 'Ahmedabad Junction',
};

/** A few plausible passenger names for mock tickets. */
const SAMPLE_NAMES = [
  'ANANYA SHARMA',
  'RAJESH IYER',
  'MEENA KUMARI',
  'SURESH PATIL',
  'FATIMA KHAN',
  'ARJUN REDDY',
  'LAKSHMI NAIR',
  'HARPREET SINGH',
  'DEBJANI BOSE',
  'VIKRAM JOSHI',
];

const findTrain = (trainNo) => TRAINS.find((t) => t.trainNo === trainNo) || null;
const stationName = (code) => STATIONS[code] || code;

module.exports = { TRAINS, STATIONS, SAMPLE_NAMES, findTrain, stationName };
