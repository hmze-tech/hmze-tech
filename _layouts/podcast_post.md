---
layout: default
---

{% include episode-parts.html post=page %}
{% assign archive_url = '/archive/' | relative_url %}
{% capture lang_attr %}{% if ep_lang != "" %} lang="{{ ep_lang }}"{% endif %}{% endcapture %}

<article class="post-page">
  <nav class="post-breadcrumb" aria-label="Breadcrumb">
    <a href="{{ archive_url }}" data-site-link>{{ site.data.ui.all_episodes }}</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">{{ ep_number | escape }}</span>
  </nav>

  <header class="post-hero">
    <div class="episode-artwork post-hero__artwork">
      {% include cover.html src=page.cover_image sizes="(min-width: 62rem) 320px, (min-width: 40rem) 30vw, 256px" priority=true %}
    </div>
    <div class="post-hero__body">
      {% include episode-meta.html post=page %}
      <h1 class="post-hero__title"{{ lang_attr }}>{% include episode-name.html %}</h1>
      <div class="post-hero__actions">
        {% if page.episode_url %}
        <a class="button button--primary" href="{{ page.episode_url | escape }}"
           data-play-episode="{{ page.url | relative_url | escape }}" aria-label="{{ site.data.ui.play }} {{ site.data.ui.play_noun }}: {{ page.title | escape }}">
          {% include play-icon.html %}
          <span data-play-label="{{ site.data.ui.play_noun }}">{{ site.data.ui.play }} {{ site.data.ui.play_noun }}</span>
        </a>
        {% endif %}
        <button class="button" type="button" data-share-episode="{{ page.url | relative_url | escape }}" hidden>{{ site.data.ui.share_episode }}</button>
        {% include platforms.html label="Follow the show on podcast platforms" lead="Follow the show on" apps=true %}
      </div>
    </div>
  </header>

  <div class="post-columns">
    <section class="post-notes" aria-labelledby="show-notes">
      <h2 class="section-title" id="show-notes">Show notes</h2>
      <div class="post-prose" data-show-notes{{ lang_attr }}>
        {{ content }}
      </div>
      {% if page.transcript_url %}
      <details class="transcript" data-transcript="{{ page.transcript_url | escape }}">
        <summary><h2 class="transcript__title">Transcript</h2></summary>
        <p class="transcript__note">Created automatically by Riverside, so names and terms can be wrong.
          <a href="{{ page.transcript_url | escape }}" target="_blank" rel="noopener">open as a text file</a></p>
        <div class="post-prose transcript__text" data-transcript-text{{ lang_attr }}></div>
        <p role="status" data-transcript-status></p>
      </details>
      {% endif %}
    </section>

    <aside class="post-follow" aria-labelledby="follow-title">
      <h2 class="post-follow__title" id="follow-title">Follow the show</h2>
      <p>A weekly podcast for senior engineering leaders.</p>
      {% include platforms.html label="Follow the show" %}
      <p><a class="text-link" href="{{ '/#newsletter' | relative_url }}" data-site-link>{{ site.data.ui.newsletter_more }}</a></p>
    </aside>
  </div>

  <nav class="post-nav" aria-label="Episode navigation">
    {% if page.previous %}
    {% capture older_label %}{% include episode-label.html post=page.previous %}{% endcapture %}
    <a class="post-nav__link post-nav__older" href="{{ page.previous.url | relative_url | escape }}" data-site-link>
      <strong>{{ site.data.ui.older_episode }}</strong>
      <small>{{ older_label | escape }}</small>
    </a>
    {% endif %}
    <a class="post-nav__all" href="{{ archive_url }}" data-site-link>{{ site.data.ui.all_episodes }}</a>
    {% if page.next %}
    {% capture newer_label %}{% include episode-label.html post=page.next %}{% endcapture %}
    <a class="post-nav__link post-nav__newer" href="{{ page.next.url | relative_url | escape }}" data-site-link>
      <strong>{{ site.data.ui.newer_episode }}</strong>
      <small>{{ newer_label | escape }}</small>
    </a>
    {% endif %}
  </nav>
</article>
