import mascotUrl from './assets/voya-mascot.webp?inline';

interface MascotProps {
  className?: string;
  label?: string;
}

/** Uses the original supplied artwork. A CSS viewport hides only its wordmark. */
export default function Mascot({className = '', label = ''}: MascotProps) {
  return <span className={'mascot-viewport ' + className}>
    <img src={mascotUrl} alt={label} draggable={false}/>
  </span>;
}
