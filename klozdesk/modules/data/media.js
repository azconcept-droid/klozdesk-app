//@ Avatar and photo resources
const RES = (id, url) => (typeof window !== 'undefined' && window.__resources && window.__resources[id]) || url;

const FACES = {
  c1:RES('p44','./avatars/p44.png'),
  c2:RES('p22','./avatars/p22.png'),
  c3:RES('p54','./avatars/p54.png'),
  c4:RES('p26','./avatars/p26.png'),
  c5:RES('p62','./avatars/p62.png'),
  c6:RES('p57','./avatars/p57.png'),
  c7:RES('p40','./avatars/p40.png'),
  c8:RES('p12','./avatars/p12.png')
};

const REP_FACES = {
  AR:RES('p45','./avatars/p45.png'),
  SO:RES('p32','./avatars/p32.png'),
  DW:RES('p33','./avatars/p33.png'),
  JL:RES('p50','./avatars/p50.png'),
  SD:'', EN:'', ME:'', FC:''
};

const PHOTOS = {
  rep:RES('p32','./avatars/p32.png'),
  mgr:RES('p76','./avatars/p76.png'),
  fin:RES('p45','./avatars/p45.png'),
  own:RES('p68','./avatars/p68.png')
};

