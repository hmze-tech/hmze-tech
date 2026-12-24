---
---
export default [
  {%- assign separator = '' -%}
  {%- for post in site.posts -%}
    {%- assign audio_url = post.episode_url | strip -%}
    {%- if audio_url != '' -%}
      {{ separator }}
      {%- include cover-src.html src=post.cover_image -%}
      {%- capture episode_label -%}{% include episode-label.html post=post %}{%- endcapture %}
  {
    "url": {{ post.url | relative_url | jsonify }},
    "title": {{ episode_label | jsonify }},
    "audio": {{ audio_url | jsonify }},
    "cover": {{ cover_small | jsonify }},
    "duration": {{ post.episode_length | jsonify }}
  }
      {%- assign separator = ',' -%}
    {%- endif -%}
  {%- endfor %}
];
