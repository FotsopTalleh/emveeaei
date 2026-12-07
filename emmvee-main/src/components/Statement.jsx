import SplitText from './reactbits/SplitText';

const POINTS = [
  ['The Footprints mark', 'Two bare footprints in place of the O\'s. Every piece carries it, from the box-logo tee to the bucket hat.'],
  ['Made as sets', 'Tees and hoodies come with matching shorts, so a full look goes together without thinking about it.'],
  ['Try before you buy', 'Put any cap, top and shorts together in the Fit Room and see the whole look first.']
];

export default function Statement() {
  return (
    <section className="brand" id="brand">
      <span className="kicker">The brand</span>
      <SplitText text="Celebrate every step." tag="h2" className="brand-h" splitType="words" delay={90} duration={1} />
      <div className="brand-pts">
        {POINTS.map(([t, d], i) => (
          <div key={t}>
            <span className="num">0{i + 1}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
