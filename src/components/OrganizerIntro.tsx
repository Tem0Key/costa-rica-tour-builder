import { ORGANIZER, ORGANIZER_STEPS } from '../content/organizer';
import type { OrganizerProfile } from '../content/organizer';

interface OrganizerIntroProps {
  profile?: OrganizerProfile;
}

export function OrganizerIntro({ profile = ORGANIZER }: OrganizerIntroProps) {
  const hasIdentity = Boolean(profile.name || profile.role || profile.introduction);
  return (
    <section className="organizer-intro" aria-labelledby="organizer-intro-title">
      <p className="organizer-kicker">После конструктора</p>
      <h2 id="organizer-intro-title">Как продолжим работу с маршрутом</h2>
      {hasIdentity && (
        <div className="organizer-profile">
          {profile.photo && (
            <img
              className="organizer-photo"
              src={`${import.meta.env.BASE_URL}${profile.photo.src.replace(/^\/+/, '')}`}
              alt={profile.photo.alt}
              width={profile.photo.width}
              height={profile.photo.height}
              loading="lazy"
              decoding="async"
            />
          )}
          <div className="organizer-person">
            {profile.name && <p className="organizer-name">{profile.name}</p>}
            {profile.role && <p className="organizer-role">{profile.role}</p>}
            {profile.introduction && <p className="organizer-bio">{profile.introduction}</p>}
          </div>
        </div>
      )}
      <ol className="organizer-steps">
        {ORGANIZER_STEPS.map((step, index) => (
          <li key={step.title}>
            <span className="organizer-step-number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="organizer-note">
        Сейчас заявку можно подготовить и сохранить. Передача организатору пока не подключена.
      </p>
    </section>
  );
}

export default OrganizerIntro;
