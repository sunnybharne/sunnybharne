import { Airliner, Skyline, Tower, Windsock } from './AirfieldScene';

const landmarks = {
  tower: <g transform="translate(2160 118) scale(1.35)"><Tower /></g>,
  windsock: <g transform="translate(2170 126) scale(1.05)"><Windsock /></g>,
  airliner: <g transform="translate(2190 40) scale(.5)"><Airliner /></g>,
};

// The sky behind a subpage title. Each page gets its own landmark on the horizon.
export default function Band({ landmark, title, children }: {
  landmark: keyof typeof landmarks;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="band">
      <Skyline>{landmarks[landmark]}</Skyline>
      <div className="wrap">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
