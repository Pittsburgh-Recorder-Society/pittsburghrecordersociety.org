/**
 * The Resources page, as data: sections of annotated links. Adding a link
 * means adding an entry here, not copying markup.
 */
export interface Resource {
  readonly name: string;
  readonly href: `https://${string}`;
  readonly note: string;
}

export interface ResourceSection {
  readonly id: string;
  readonly title: string;
  readonly intro?: string;
  readonly resources: readonly Resource[];
  readonly footnote?: string;
}

export const RESOURCE_SECTIONS: readonly ResourceSection[] = [
  {
    id: 'sheet-music',
    title: 'Free sheet music',
    intro: 'A wealth of recorder music is free online. Some of the best sources:',
    resources: [
      {
        name: 'IMSLP (International Music Score Library Project)',
        href: 'https://imslp.org',
        note: 'The largest collection of free public-domain scores. Search for recorder sonatas, consort music, and more.',
      },
      {
        name: 'CPDL (Choral Public Domain Library)',
        href: 'https://www.cpdl.org',
        note: 'Vocal music that works well on recorders: Renaissance part-songs, madrigals, and motets.',
      },
      {
        name: '8notes: recorder',
        href: 'https://www.8notes.com/recorder/',
        note: 'Free sheet music arranged for recorder at various levels, with play-along audio.',
      },
      {
        name: 'Free-scores.com',
        href: 'https://www.free-scores.com',
        note: 'A large library of free scores, including recorder arrangements.',
      },
      {
        name: 'Serpent Publications',
        href: 'https://www.serpentpublications.org',
        note: 'Free recorder ensemble music, including many pieces suited to chapter meetings.',
      },
    ],
  },
  {
    id: 'organizations',
    title: 'Recorder organizations',
    resources: [
      {
        name: 'American Recorder Society (ARS)',
        href: 'https://americanrecorder.org',
        note: 'Our parent organization. Membership includes American Recorder magazine and access to workshops and events.',
      },
      {
        name: 'Chatham Baroque',
        href: 'https://www.chathambaroque.org',
        note: 'Pittsburgh’s early music ensemble, presenting Medieval, Renaissance, Baroque, and Classical concerts.',
      },
    ],
  },
  {
    id: 'workshops',
    title: 'Workshops and summer programs',
    resources: [
      {
        name: 'Mideast Early Music Workshop',
        href: 'https://www.earlymusicweekmideast.org',
        note: 'Every July at LaRoche University here in Pittsburgh. Mostly recorder, with classes in viol, baroque flute, voice, early brass, and crumhorn. Many members attend.',
      },
      {
        name: 'Amherst Early Music',
        href: 'https://www.amherstearlymusic.org',
        note: 'Workshops and online classes throughout the year, including the Spring Break Workshop in April.',
      },
    ],
  },
  {
    id: 'teachers',
    title: 'Finding a teacher',
    resources: [
      {
        name: 'ARS teacher directory',
        href: 'https://americanrecorder.org/find_recorder_teachers.php',
        note: 'Search for recorder teachers by location, including those who teach online.',
      },
    ],
    footnote: 'You can also ask at a meeting: members may know local teachers.',
  },
  {
    id: 'shops',
    title: 'Recorder shops',
    intro: 'Online retailers specializing in recorders:',
    resources: [
      {
        name: 'Von Huene Workshop',
        href: 'https://www.vonhuene.com',
        note: 'Maker and retailer of fine recorders, based in the Boston area.',
      },
      { name: 'Sweet Pipes', href: 'https://www.sweetpipes.com', note: 'Recorders, music, and teaching materials.' },
      {
        name: 'Lazar’s Early Music',
        href: 'https://www.lazarsearlymusic.com',
        note: 'A wide selection of recorders and other early instruments.',
      },
    ],
  },
];
