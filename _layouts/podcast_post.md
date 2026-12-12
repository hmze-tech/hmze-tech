---
layout: default
---

{% capture episode_label %}{% include episode-label.html post=page %}{% endcapture %}
{% assign episode_number = episode_label | split: ' - ' | first %}
{% assign episode_prefix = episode_number | append: ' - ' %}
{% assign episode_title = episode_label | remove_first: episode_prefix %}
{% assign cover = page.cover_image | default: site.logo %}
{% assign archive_url = '/archive/' | relative_url %}
{% assign platforms = site.data.social | where: 'player', true %}

<article class="post-page">
  <nav class="post-breadcrumb" aria-label="Breadcrumb">
    <a href="{{ archive_url }}" data-site-link>All episodes</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">{{ episode_number | escape }}</span>
  </nav>

  <header class="post-hero">
    {% if cover %}
    <div class="episode-artwork post-hero__artwork">
      <img src="{{ cover | relative_url | escape }}" alt="">
    </div>
    {% endif %}
    <div class="post-hero__body">
      <p class="episode-meta">
        <span class="episode-meta__number">{{ episode_number | escape }}</span>
        <span aria-hidden="true">·</span>
        <time datetime="{{ page.date | date: '%Y-%m-%d' }}">{{ page.date | date: '%b %-d, %Y' }}</time>
      </p>
      <h1 class="post-hero__title">{{ episode_title | escape }}</h1>
      <div class="post-hero__actions">
        {% if page.episode_url %}
        <a class="episode-play episode-play--primary" href="{{ page.episode_url | escape }}"
           data-play-episode="{{ page.url | relative_url | escape }}" aria-label="Play episode: {{ page.title | escape }}">
          <span class="play-icon" aria-hidden="true"></span>
          <span data-play-label>Play episode</span>
        </a>
        {% endif %}
        <nav class="platform-links platform-links--detail" aria-label="Find the show on podcast platforms">
          {% for platform in platforms %}
          <a class="platform-link" href="{{ platform.url | escape }}" aria-label="{{ platform.label | escape }}" target="_blank" rel="noopener noreferrer">
            <img src="{{ platform.icon | relative_url }}" alt="" width="20" height="20">
            <span>{{ platform.name | escape }}</span>
          </a>
          {% endfor %}
        </nav>
      </div>
    </div>
  </header>

  <section class="post-prose" aria-labelledby="show-notes">
    <h2 class="section-title" id="show-notes">Show notes</h2>
    {{ content }}
  </section>

  <nav class="post-nav" aria-label="Episode navigation">
    {% if page.previous %}
    {% capture older_label %}{% include episode-label.html post=page.previous %}{% endcapture %}
    <a class="post-nav__link post-nav__older" href="{{ page.previous.url | relative_url | escape }}" data-site-link>
      <span class="post-nav__arrow" aria-hidden="true">←</span>
      <span>
        <strong>Older episode</strong>
        <small>{{ older_label | escape }}</small>
      </span>
    </a>
    {% endif %}
    <a class="post-nav__all" href="{{ archive_url }}" data-site-link>All episodes</a>
    {% if page.next %}
    {% capture newer_label %}{% include episode-label.html post=page.next %}{% endcapture %}
    <a class="post-nav__link post-nav__newer" href="{{ page.next.url | relative_url | escape }}" data-site-link>
      <span>
        <strong>Newer episode</strong>
        <small>{{ newer_label | escape }}</small>
      </span>
      <span class="post-nav__arrow" aria-hidden="true">→</span>
    </a>
    {% endif %}
  </nav>
</article>
