import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { CITY_PAGES, CITY_PAGE_BY_SLUG } from "../data/citySeoData.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../utils/api.js";
import { optimizeImageUrl, usePageSeo } from "../utils/useSeo.js";
import "./equipment_list.css";
import "./city_page.css";

export default function CityPage() {
  const { slug } = useParams();
  const city = CITY_PAGE_BY_SLUG[slug] || CITY_PAGES[0];
  return <CityPageView key={city.slug} city={city} />;
}

function CityPageView({ city }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest(`/api/equipment?district=${encodeURIComponent(city.district)}&limit=12`)
      .then((res) => {
        if (!active) return;
        setErrorMessage("");
        setItems(res.equipment || []);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err.message || "Could not load city machinery listings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [city.district]);

  const itemListSchema =
    items.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${city.h1} — Kissan Markaz`,
          itemListElement: items.map((item, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: item.name,
            url: `https://kissanmarkaz-website.web.app/equipment/${item._id}`,
          })),
        }
      : null;

  usePageSeo({
    title: city.title,
    description: city.metaDescription,
    canonicalPath: `/city/${city.slug}`,
    structuredData: itemListSchema,
  });

  return (
    <main className="city-page">
      <Navbar />

      <div className="city-container">
        <nav className="city-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span>/</span>
          <Link to="/equipment">Browse Machinery</Link>
          <span>/</span>
          <span>{city.district}</span>
        </nav>

        <header className="city-hero">
          <p className="city-eyebrow">{city.district} · Dera Ghazi Khan Division</p>
          <h1>{city.h1}</h1>
          <p className="city-intro">{city.intro}</p>

          <div className="city-tehsils" aria-label="Covered tehsils and towns">
            {city.tehsils.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>

          <div className="city-cta-row">
            <Link
              to={`/equipment?district=${encodeURIComponent(city.district)}`}
              className="city-btn-primary"
            >
              Filter All {city.district} Equipment
            </Link>
            <Link to="/operators" className="city-btn-secondary">
              Browse Skilled Operators
            </Link>
            <Link to="/signup?role=owner" className="city-btn-secondary">
              List Your Machine
            </Link>
          </div>
        </header>

        <section aria-labelledby="city-listings-heading">
          <div className="city-list-head">
            <h2 id="city-listings-heading">
              Available Machinery in {city.district}
            </h2>
            {!loading && (
              <p className="city-count-pill">
                {items.length} {items.length === 1 ? "machine" : "machines"} available
              </p>
            )}
          </div>

          {errorMessage && (
            <div className="eq-state eq-error" role="alert">
              {errorMessage}
            </div>
          )}

          {loading ? (
            <div className="eq-state">Loading {city.district} listings...</div>
          ) : items.length === 0 ? (
            <div className="eq-state">
              <h3>Is shehar mein abhi machines add ho rahi hain</h3>
              <p>
                {city.district} mein abhi approved machinery listings shamil ki ja rahi hain.
                Aap poore Dera Ghazi Khan Division ka catalog dekh sakte hain ya apni machine
                register kar sakte hain.
              </p>
              <div className="city-cta-row" style={{ justifyContent: "center" }}>
                <Link to="/equipment" className="city-btn-primary">
                  Browse All Equipment
                </Link>
                <Link to="/signup?role=owner" className="city-btn-secondary">
                  Register as Machinery Owner
                </Link>
              </div>
            </div>
          ) : (
            <div className="eq-grid">
              {items.map((item, idx) => {
                const catLabel = CATEGORY_LABELS[item.category] || item.category;
                const cityLabel = item.district || item.location || city.district;
                return (
                  <article key={item._id} className="eq-card">
                    <div className="eq-card-image">
                      {item.operatorIncluded && (
                        <span className="eq-offer-badge">
                          Offer · Operator Included
                        </span>
                      )}
                      {item.images?.[0] ? (
                        <img
                          src={optimizeImageUrl(item.images[0], 720)}
                          alt={`${catLabel} — ${item.name} in ${cityLabel}`}
                          loading={idx < 3 ? "eager" : "lazy"}
                          decoding="async"
                        />
                      ) : (
                        <div className="eq-card-placeholder">{catLabel}</div>
                      )}
                    </div>

                    <div className="eq-card-body">
                      <div className="eq-card-top-meta">
                        <span className="eq-card-cat">{catLabel}</span>
                        {item.equipmentCode && (
                          <span className="eq-card-dist">{item.equipmentCode}</span>
                        )}
                      </div>

                      <h3>{item.name}</h3>
                      <p className="eq-card-meta">
                        {item.location}
                        {item.district && !item.location?.includes(item.district)
                          ? `, ${item.district}`
                          : ""}
                        {item.owner?.name ? ` · ${item.owner.name}` : ""}
                      </p>
                      <p className="eq-card-inclusions">
                        {item.operatorIncluded ? "Operator included" : "Operator optional"}
                        {" · "}
                        {item.fuelIncluded ? "Fuel included" : "Fuel separate"}
                      </p>
                      <div className="eq-card-rates">
                        {item.pricePerDay && (
                          <span>
                            <strong>{formatPKR(item.pricePerDay)}</strong> / day
                          </span>
                        )}
                        {item.pricePerHour && (
                          <span>
                            <strong>{formatPKR(item.pricePerHour)}</strong> / hr
                          </span>
                        )}
                        {item.pricePerAcre && (
                          <span>
                            <strong>{formatPKR(item.pricePerAcre)}</strong> / acre
                          </span>
                        )}
                      </div>

                      <Link to={`/equipment/${item._id}`} className="eq-card-link">
                        View details &amp; book
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="city-other-cities" aria-label="Other cities in Dera Ghazi Khan Division">
          <h2>Other Active Service Cities</h2>
          <div className="city-chips-grid">
            {CITY_PAGES.map((other) => (
              <Link
                key={other.slug}
                to={`/city/${other.slug}`}
                className={`city-chip-link ${other.slug === city.slug ? "is-active" : ""}`}
              >
                {other.district} — Tractor &amp; Harvester Rent
              </Link>
            ))}
          </div>
        </section>
      </div>

      <Footer />
    </main>
  );
}
