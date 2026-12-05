---
layout: default
research_intro: My research interests lie at the intersection of numerical analysis, scientific computing, and AI for mathematics, with a particular focus on computational methods and analysis for geometric flows.
---

<style>
.mobile-research-intro {
  display: none;
}

.home-illustration {
  float: right;
  width: 240px;
  max-width: 40%;
  height: auto;
  margin: 0 0 20px 28px;
}

@media (max-width: 600px) {
  .mobile-research-intro {
    display: block;
  }

  .desktop-research-intro {
    display: none;
  }

  .home-illustration {
    float: none;
    display: block;
    width: 180px;
    max-width: 80%;
    margin: 0 auto 24px;
  }
}
</style>

<p class="mobile-research-intro">{{ page.research_intro }}</p>

<img
  class="home-illustration"
  src="{{ '/images/geometric-flow-480.webp' | relative_url }}"
  srcset="{{ '/images/geometric-flow-480.webp' | relative_url }} 480w, {{ '/images/geometric-flow-720.webp' | relative_url }} 720w"
  sizes="(max-width: 600px) 180px, 240px"
  width="480"
  height="600"
  alt="Ink-wash illustration of a geometric surface"
/>

Welcome to my homepage!

I received my Ph.D. in Computational Mathematics from the School of Mathematical Sciences, Shanghai Jiao Tong University, in 2026. During my doctoral studies, I was also affiliated with the Institute of Natural Sciences.

<p class="desktop-research-intro">{{ page.research_intro }}</p>

Now I prefer to call myself a **vibe-mathematician**. I'm interested in everything AI4S, AI4Math and AI4CompMath. All my research starting November 2026 rely on AI.

<div style="clear: both;"></div>
