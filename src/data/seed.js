export const defaultDetails = {
  name: 'Lotus PG',
  owner: 'Pradeep Chaudhary',
  phone: '+91 8802587934',
  email: 'lotuspg1974@gmail.com',
  address: 'Lotus PG, N11, Rasoolpur Nawada, B Block, Sector 62, Noida, Uttar Pradesh 201309',
  plusCode: 'J999+HG Noida, Uttar Pradesh',
  mapsUrl: 'https://maps.app.goo.gl/gFCqrg1Hx7PuGPiA6',
  apkUrl: './downloads/lotus-pg-app.apk',
  headline: 'Independent rooms in Sector 62, Noida. Your space, without the hassle.',
  rentNote: 'Electricity is billed separately by sub-meter.',
  rent1: '',
  rent2: '',
  rent3: '',
  deposit1: 9000,
  deposit2: 8000,
  deposit3: 6000,
  notice: '',
}

// Sample rooms only. No residents are created.
export const sampleRooms = () => [
  ['101', 'Ground', 2, 7500], ['102', 'Ground', 3, 6000], ['201', '1st', 2, 8000],
  ['202', '1st', 3, 6500], ['301', '2nd', 2, 7500], ['302', '2nd', 3, 6000],
].map(([number, floor, type, rent]) => ({ id: `room-${number}`, number, floor, type, capacity: type, rent, meter: 0, beds: [], occupiedBeds: 0 }))

export const sampleGallery = () => [
  ['exterior', 'Building exterior', 'Exterior'], ['room-2', '2-seater room', 'Rooms'],
  ['room-3', '3-seater room', 'Rooms'], ['wifi', 'Common study room', 'Amenities'],
  ['laundry', 'Laundry area', 'Amenities'],
].map(([file, title, category], order) => ({ id: file, url: `./gallery/${file}.svg`, title, category, order }))
