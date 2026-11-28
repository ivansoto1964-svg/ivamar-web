// The cities reflect retailer listings, which may use a postal city for nearby stores.
// Publix: https://www.publix.com/-/media/documents/cyberpages/publix-instacart-participating-store-list.pdf
const counties = [
  ['polk', 'Polk', [
    ['auburndale', 'Auburndale'], ['bartow', 'Bartow'], ['davenport', 'Davenport'],
    ['haines-city', 'Haines City'], ['lake-wales', 'Lake Wales'], ['lakeland', 'Lakeland'],
    ['mulberry', 'Mulberry'], ['winter-haven', 'Winter Haven'],
  ]],
  ['orange', 'Orange', [
    ['apopka', 'Apopka'], ['maitland', 'Maitland'], ['ocoee', 'Ocoee'], ['orlando', 'Orlando'],
    ['windermere', 'Windermere'], ['winter-garden', 'Winter Garden'], ['winter-park', 'Winter Park'],
  ]],
  ['osceola', 'Osceola', [
    ['celebration', 'Celebration'], ['kissimmee', 'Kissimmee'], ['st-cloud', 'St. Cloud'],
  ]],
  ['seminole-county', 'Seminole', [
    ['altamonte-springs', 'Altamonte Springs'], ['casselberry', 'Casselberry'], ['lake-mary', 'Lake Mary'],
    ['longwood', 'Longwood'], ['oviedo', 'Oviedo'], ['sanford', 'Sanford'], ['winter-springs', 'Winter Springs'],
  ]],
  ['lake', 'Lake', [
    ['clermont', 'Clermont'], ['eustis', 'Eustis'], ['groveland', 'Groveland'], ['leesburg', 'Leesburg'],
    ['minneola', 'Minneola'], ['mount-dora', 'Mount Dora'], ['tavares', 'Tavares'],
  ]],
  ['hillsborough', 'Hillsborough', [
    ['apollo-beach', 'Apollo Beach'], ['brandon', 'Brandon'], ['lithia', 'Lithia'],
    ['plant-city', 'Plant City'], ['riverview', 'Riverview'], ['seffner', 'Seffner'], ['tampa', 'Tampa'],
    ['temple-terrace', 'Temple Terrace'], ['valrico', 'Valrico'], ['wimauma', 'Wimauma'],
  ]],
  ['pinellas', 'Pinellas', [
    ['belleair-bluffs', 'Belleair Bluffs'], ['clearwater', 'Clearwater'], ['dunedin', 'Dunedin'],
    ['largo', 'Largo'], ['madeira-beach', 'Madeira Beach'], ['palm-harbor', 'Palm Harbor'],
    ['pinellas-park', 'Pinellas Park'], ['seminole', 'Seminole'], ['south-pasadena', 'South Pasadena'],
    ['st-pete-beach', 'St. Pete Beach'], ['st-petersburg', 'St. Petersburg'],
    ['tarpon-springs', 'Tarpon Springs'], ['treasure-island', 'Treasure Island'],
  ]],
  ['pasco', 'Pasco', [
    ['dade-city', 'Dade City'], ['holiday', 'Holiday'], ['hudson', 'Hudson'],
    ['land-o-lakes', 'Land O’ Lakes'], ['new-port-richey', 'New Port Richey'],
    ['port-richey', 'Port Richey'], ['san-antonio', 'San Antonio'], ['trinity', 'Trinity'],
    ['wesley-chapel', 'Wesley Chapel'], ['zephyrhills', 'Zephyrhills'],
  ]],
];

const cities = new Map(counties.flatMap(([, , areas]) => areas));

const stores = [
  {
    id: 'publix',
    name: 'Publix',
    url: 'https://www.publix.com/savings/weekly-ad',
    locations: 'https://www.publix.com/locations',
    towns: [...cities.keys()],
  },
  {
    id: 'aldi',
    name: 'ALDI',
    url: 'https://www.aldi.us/store/aldi/flyers/view/weekly/print',
    locations: 'https://www.aldi.us/store/aldi/pages/locator',
    towns: ['lake-wales', 'lakeland', 'orlando', 'kissimmee', 'tampa', 'st-petersburg'],
  },
  {
    id: 'bravo',
    name: 'Bravo Supermarkets',
    url: 'https://www.bravosupermarkets.com/weekly-circular',
    locations: 'https://locations.bravosupermarkets.com/',
    towns: ['orlando', 'winter-garden', 'kissimmee', 'casselberry', 'longwood', 'sanford', 'tampa'],
  },
  {
    id: 'cacciatore',
    name: 'Cacciatore Bros.',
    url: 'https://cacciatorebros.com/#weekly-specials',
    locations: 'https://cacciatorebros.com/#contact',
    towns: ['tampa'],
  },
  {
    id: 'key-food',
    name: 'Key Food',
    locations: 'https://keyfoodflorida.com/contact-us/',
    towns: ['kissimmee', 'winter-garden'],
    ads: [
      { city: 'kissimmee', address: 'Fortune Rd', url: 'https://www.keyfood.com/stores/4322/flyers' },
      { city: 'kissimmee', address: 'N John Young Pkwy', url: 'https://www.keyfood.com/stores/4380/flyers' },
      { city: 'winter-garden', address: 'S Dillard St', url: 'https://www.keyfood.com/stores/4256/flyers' },
    ],
  },
  {
    id: 'presidente',
    name: 'Presidente Supermarkets',
    url: 'https://presidentesupermarkets.com/weekly-promotions/',
    locations: 'https://presidentesupermarkets.com/locations/',
    towns: ['orlando', 'kissimmee'],
  },
  {
    id: 'save-a-lot',
    name: 'Save A Lot',
    locations: 'https://savealot.com/',
    towns: ['lakeland', 'tampa'],
    ads: [
      { city: 'lakeland', address: 'E Memorial Blvd', url: 'https://savealot.com/stores/30018/flyers' },
      { city: 'tampa', address: 'E Bearss Ave', url: 'https://savealot.com/stores/30017/flyers' },
    ],
  },
  {
    id: 'sedanos',
    name: 'Sedano’s',
    url: 'https://www.sedanos.com/weekly-flyer',
    locations: 'https://www.sedanos.com/stores',
    towns: ['orlando', 'kissimmee'],
  },
  {
    id: 'sprouts',
    name: 'Sprouts Farmers Market',
    url: 'https://www.sprouts.com/weekly-ad/',
    locations: 'https://www.sprouts.com/stores/fl/',
    towns: ['orlando', 'winter-park', 'oviedo', 'clermont', 'tampa', 'valrico', 'palm-harbor',
      'clearwater', 'st-petersburg', 'new-port-richey'],
  },
  {
    id: 'winn-dixie',
    name: 'Winn-Dixie',
    url: 'https://www.winndixie.com/weeklyad',
    locations: 'https://www.winndixie.com/locator?search=33618',
    towns: ['tampa'],
  },
];

module.exports = { counties, cities, stores };
