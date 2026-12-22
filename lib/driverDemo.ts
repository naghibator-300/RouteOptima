// Fictional handoffs at the public demo pins. Parcel IDs stay with the stop
// when the solver transfers a delivery to another van.
export const drivers = ['Alex Rusu', 'Irina Popa', 'Mihai Lupu']
export const parcels: Record<string, {id:string, contents:string, note:string}> = {
  'Centru': {id:'RO-101', contents:'Printed menus', note:'Leave both boxes with reception.'},
  'Buiucani': {id:'RO-102', contents:'Coffee beans', note:'Use the café side entrance.'},
  'Alba Iulia': {id:'RO-103', contents:'Bakery trays', note:'Exchange for the empty trays.'},
  'Râșcani': {id:'RO-104', contents:'Office paper', note:'Keep dry. Deliver to the stockroom.'},
  'Circul': {id:'RO-105', contents:'Event programmes', note:'Ask for the event coordinator.'},
  'Ciocana': {id:'RO-106', contents:'Sports kits', note:'Collect a signature at the front desk.'},
  'Botanica': {id:'RO-107', contents:'Ceramic pots', note:'Fragile. Keep both crates upright.'},
  'Dacia': {id:'RO-108', contents:'Bike parts', note:'Hand over at the workshop counter.'},
  'Valea Trandafirilor': {id:'RO-109', contents:'Books', note:'Deliver to the reading room desk.'}
}
