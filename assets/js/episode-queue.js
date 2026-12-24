---
---
export default [
  {%- assign separator = '' -%}
  {%- for post in site.posts -%}
    {%- assign audio_url = post.episode_url | strip -%}
    {%- if audio_url != '' -%}
      {{ separator }}
      {%- include cover-src.html src=post.cover_image -%}
      {%- include episode-parts.html post=post -%}
  {
    "url": {{ post.url | relative_url | jsonify }},
    "title": {{ ep_label | jsonify }},
    "number": {{ ep_number | jsonify }},
    "name": {{ ep_title | jsonify }},
    "guest": {{ ep_guest | jsonify }},
    "audio": {{ audio_url | jsonify }},
    "cover": {{ cover_small | jsonify }},
    "duration": {{ post.episode_length | jsonify }}
  }
      {%- assign separator = ',' -%}
    {%- endif -%}
  {%- endfor %}
];
