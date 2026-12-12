---
---
export default [
  {%- assign separator = '' -%}
  {%- for post in site.posts -%}
    {%- assign audio_url = post.episode_url | strip -%}
    {%- if audio_url != '' -%}
      {{ separator }}
      {%- capture episode_label -%}{% include episode-label.html post=post %}{%- endcapture %}
  {
    "url": {{ post.url | relative_url | jsonify }},
    "title": {{ episode_label | jsonify }},
    "audio": {{ audio_url | jsonify }},
    "cover": {{ post.cover_image | jsonify }},
    "duration": {{ post.episode_length | jsonify }}
  }
      {%- assign separator = ',' -%}
    {%- endif -%}
  {%- endfor %}
];
