export function Background() {
  return (
    <div className="app-bg" aria-hidden="true">
      <img
        src={`${import.meta.env.BASE_URL}backdrop.png`}
        alt=""
        draggable={false}
        className="app-bg-image"
      />
      <div className="app-bg-veil" />
      <svg className="ribbons" viewBox="0 0 430 850" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="foil" x1="0" x2="1" y1="0" y2=".75">
            {["#080808","#505050","#eee","#333","#030303","#191919","#888","#fafafa","#303030","#080808"].map((stop,i)=>
              <stop key={i} offset={i/9} stopColor={stop}/>)}
          </linearGradient>
          <path id="curve" d="M-80 120 C310 440 544 -74 422 280 S-64 395 28 629 S540 466 492 838" />
        </defs>
        <g fill="none" stroke="url(#foil)">
          <use href="#curve" strokeWidth="93" opacity=".29"/>
          <use href="#curve" strokeWidth="60" stroke="black" opacity=".52"/>
          {Array.from({length:13}, (_,i) =>
            <use href="#curve" key={i} transform={"translate(0 "+(i*5-36)+")"} strokeWidth={i%4 === 0 ? 2 : .7} opacity={i%4 === 0 ? .8 : .3}/>)}
        </g>
      </svg>
    </div>
  );
}
