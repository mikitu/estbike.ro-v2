import { ArrowLink, Photo } from "./visuals";

export function UniverseCard({ name, description, image, imageAlt, href, sizes, className = "" }: {
  name: string;
  description: string;
  image: string;
  imageAlt?: string;
  href: string;
  sizes: string;
  className?: string;
}) {
  return (
    <ArrowLink href={href} className={"universe-card " + className}>
      <span className="universe-media">
        <Photo file={image} alt={imageAlt} sizes={sizes} />
      </span>
      <span className="universe-copy">
        <strong>{name}</strong>
        <small>{description}</small>
      </span>
    </ArrowLink>
  );
}
