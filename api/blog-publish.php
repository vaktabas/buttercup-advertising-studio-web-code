<?php
/**
 * BUTTERCUP — BLOG PUBLISHER API
 * Used by admin/blog-editor.html.
 *
 * Actions (POST JSON):
 *   status     -> is the GitHub publishing token configured?
 *   save_token -> store a GitHub token (outside public_html, never in the repo)
 *   preview    -> return the generated article HTML (nothing is published)
 *   publish    -> commit article + images + blog listing + sitemap to GitHub (main).
 *                 Hostinger auto-deploys main, so the blog goes live ~1 minute later.
 */

if (!defined('BTR_LIB_ONLY')) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
}

const BTR_PASSWORD   = 'branding@gmail.com';
const BTR_REPO       = 'vaktabas/buttercup-advertising-studio-web-code';
const BTR_BRANCH     = 'main';
const BTR_SITE       = 'https://buttercup.in';
const BTR_TEMPLATE   = 'blogs/brand-positioning-strategy-guide.html';
const BTR_LISTING    = 'pages/blogs/index.html';
const BTR_SITEMAP    = 'sitemap.xml';

function out($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}


// -------------------------------------------------------------------------
// Private storage (outside public_html, survives deploys)
// -------------------------------------------------------------------------
function privateDir() {
    $c = [];
    $docRoot = !empty($_SERVER['DOCUMENT_ROOT']) ? realpath($_SERVER['DOCUMENT_ROOT']) : realpath(__DIR__ . '/..');
    if ($docRoot) {
        $p1 = dirname($docRoot);
        if ($p1 && $p1 !== '/' && $p1 !== $docRoot) $c[] = $p1 . '/btr_permanent_storage';
    }
    $home = getenv('HOME') ?: ($_SERVER['HOME'] ?? '');
    if ($home && $home !== '/') $c[] = rtrim($home, '/') . '/btr_permanent_storage';
    foreach ($c as $d) {
        if (!is_dir($d)) @mkdir($d, 0700, true);
        if (is_dir($d) && is_writable($d)) return $d;
    }
    return null;
}
function tokenFile() { $d = privateDir(); return $d ? $d . '/github-publisher.json' : null; }
function loadToken() {
    $f = tokenFile();
    if (!$f || !is_file($f)) return null;
    $j = json_decode((string)@file_get_contents($f), true);
    return is_array($j) && !empty($j['token']) ? $j['token'] : null;
}

// -------------------------------------------------------------------------
// GitHub API
// -------------------------------------------------------------------------
function gh($method, $path, $body = null, $raw = false) {
    $token = loadToken();
    if (!$token) throw new Exception('GitHub token is not configured yet.');
    $ch = curl_init('https://api.github.com' . $path);
    $headers = [
        'Authorization: Bearer ' . $token,
        'User-Agent: buttercup-blog-publisher',
        'X-GitHub-Api-Version: 2022-11-28',
        'Accept: ' . ($raw ? 'application/vnd.github.raw' : 'application/vnd.github+json'),
    ];
    if ($body !== null) $headers[] = 'Content-Type: application/json';
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_TIMEOUT        => 60,
    ]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    $res  = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    if ($res === false) throw new Exception('GitHub connection failed: ' . $err);
    if ($raw) return [$code, $res];
    return [$code, json_decode($res, true)];
}
function ghFile($path) {
    [$code, $body] = gh('GET', '/repos/' . BTR_REPO . '/contents/' . $path . '?ref=' . BTR_BRANCH, null, true);
    if ($code === 404) return null;
    if ($code !== 200) throw new Exception("GitHub read failed for $path (HTTP $code)");
    return $body;
}

// -------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------
function e($s) { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
function slugify($s) {
    $s = strtolower(trim((string)$s));
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim(substr(trim($s, '-'), 0, 80), '-');
}
function richText($text) {
    $text = str_replace(["\r\n", "\r"], "\n", trim((string)$text));
    $html = '';
    foreach (preg_split('/\n{2,}/', $text) as $block) {
        $lines = array_values(array_filter(array_map('trim', explode("\n", $block)), 'strlen'));
        $para = []; $list = [];
        $flush = function () use (&$para, &$list, &$html) {
            if ($para) { $html .= '      <p>' . implode('<br>', array_map('e', $para)) . "</p>\n"; $para = []; }
            if ($list) {
                $html .= "      <ul role=\"list\">\n";
                foreach ($list as $l) $html .= '        <li>' . e($l) . "</li>\n";
                $html .= "      </ul>\n"; $list = [];
            }
        };
        foreach ($lines as $l) {
            if (preg_match('/^[-•*]\s+(.*)$/u', $l, $m)) {
                if ($para) $flush();
                $list[] = $m[1];
            } else {
                if ($list) $flush();
                $para[] = $l;
            }
        }
        $flush();
    }
    return $html;
}
function decodeImage($dataUrl, $label) {
    if (!preg_match('#^data:image/(jpeg|jpg|png|webp);base64,(.+)$#s', (string)$dataUrl, $m)) {
        throw new Exception("$label: please upload a JPG, PNG or WebP image.");
    }
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) < 200) throw new Exception("$label: image could not be read.");
    if (strlen($bin) > 6 * 1024 * 1024) throw new Exception("$label: image is larger than 6 MB.");
    $ext = $m[1] === 'jpeg' ? 'jpg' : $m[1];
    return [$bin, $ext];
}
function cardHtml($b, $i) {
    $num  = str_pad((string)($i + 1), 2, '0', STR_PAD_LEFT);
    $img  = e('../../' . $b['image']);
    $t    = e($b['title']);
    $cat  = e($b['category']);
    $rt   = e($b['read_time']);
    $slug = e($b['slug']);
    $load = $i < 3 ? 'eager' : 'lazy';
    return <<<HTML


        <!-- Card {$num} -->
        <div class="em-card" data-index="{$i}" data-slug="{$slug}" data-category="{$cat}">
          <a href="../../blogs/{$slug}.html" class="em-card-link" aria-label="{$t}" draggable="false">
            <div class="em-card-inner">
              <div class="em-card-media">
                <img src="{$img}" alt="{$t}" loading="{$load}" class="em-card-img" draggable="false" />
                <div class="em-card-scanline"></div>
                <div class="em-card-glitch-layer"></div>
                <div class="em-card-vignette"></div>
              </div>
              <div class="em-card-badge">
                <span class="em-tag">{$cat}</span>
                <span class="em-time">{$rt}</span>
              </div>
              <div class="em-card-info">
                <div class="em-card-num">{$num}</div>
                <h3 class="em-card-title">{$t}</h3>
                <div class="em-card-action">
                  <span>Explore Article</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <line x1="7" y1="17" x2="17" y2="7"></line>
                    <polyline points="7 7 17 7 17 17"></polyline>
                  </svg>
                </div>
              </div>
              <div class="em-card-neon-border"></div>
            </div>
          </a>
          <!-- Real-time Floor Reflection -->
          <div class="em-card-reflection" aria-hidden="true">
            <div class="em-reflection-inner">
              <img src="{$img}" alt="" class="em-reflection-img" draggable="false" />
              <div class="em-reflection-mask"></div>
              <div class="em-reflection-border"></div>
            </div>
          </div>
        </div>

HTML;
}
function relatedCardHtml($b) {
    $t = e($b['title']);
    $d = e($b['desc']);
    $img = '../' . e($b['image']);
    $slug = e($b['slug']);
    return <<<HTML

        <div role="listitem" class="w-dyn-item">
          <a href="../blogs/{$slug}.html" class="cards w-inline-block">
            <div class="thumbnail-wrapper">
              <img src="{$img}" alt="{$t}" class="thumbnail" loading="lazy" />
            </div>
            <div class="blog-content_wrapper">
              <div class="text-3x_base is-medium">{$t}</div>
              <div class="text-2x_base">{$d}</div>
              <div class="spacer-small"></div>
              <div class="read-more">
                <p>Read More..</p>
                <div class="button-arrow_wrapper">
                  <div class="button-arrow w-embed">
                    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" fill="currentColor" viewBox="0 0 256 256"><path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z"></path></svg>
                  </div>
                </div>
              </div>
            </div>
          </a>
        </div>

HTML;
}
function mustReplace($pattern, $replacement, $subject, $label, $limit = 1) {
    $count = 0;
    $res = preg_replace_callback($pattern, is_callable($replacement) ? $replacement : fn() => $replacement, $subject, $limit, $count);
    if ($res === null || $count < 1) throw new Exception("Template changed: could not update $label.");
    return $res;
}

// -------------------------------------------------------------------------
// Validate the submitted blog
// -------------------------------------------------------------------------
function validateBlog($in, $needImages) {
    $b = [];
    $b['title'] = trim((string)($in['title'] ?? ''));
    if (mb_strlen($b['title']) < 8) throw new Exception('Blog title is required (at least 8 characters).');
    $b['slug'] = slugify(($in['slug'] ?? '') !== '' ? $in['slug'] : $b['title']);
    if (strlen($b['slug']) < 3) throw new Exception('URL slug is not valid.');
    $b['category'] = trim((string)($in['category'] ?? ''));
    if ($b['category'] === '') throw new Exception('Category is required.');
    $b['desc'] = trim((string)($in['desc'] ?? ''));
    if (mb_strlen($b['desc']) < 30) throw new Exception('Short description is required (at least 30 characters).');
    $b['intro'] = trim((string)($in['intro'] ?? ''));
    if (mb_strlen($b['intro']) < 30) throw new Exception('Intro paragraph is required (at least 30 characters).');
    $b['quote'] = trim((string)($in['quote'] ?? ''));
    $b['heroAlt'] = trim((string)($in['heroAlt'] ?? '')) ?: $b['title'];

    $b['sections'] = [];
    foreach (($in['sections'] ?? []) as $i => $s) {
        $h = trim((string)($s['heading'] ?? ''));
        $t = trim((string)($s['text'] ?? ''));
        if ($h === '' && $t === '' && empty($s['image'])) continue;
        $n = $i + 1;
        if ($h === '') throw new Exception("Section $n: heading is required.");
        if (mb_strlen($t) < 20) throw new Exception("Section $n: description is required (at least 20 characters).");
        $b['sections'][] = ['heading' => $h, 'text' => $t, 'image' => $s['image'] ?? '', 'imageAlt' => trim((string)($s['imageAlt'] ?? '')) ?: $h];
    }
    if (!$b['sections']) throw new Exception('Add at least one section (heading + description).');

    if ($needImages && empty($in['heroImage'])) throw new Exception('Main (hero) image is required.');
    $b['heroImage'] = $in['heroImage'] ?? '';

    $words = str_word_count(strip_tags($b['intro'] . ' ' . implode(' ', array_map(fn($s) => $s['heading'] . ' ' . $s['text'], $b['sections']))));
    $b['read_time'] = max(1, (int)ceil($words / 200)) . ' min read';

    $tz = new DateTimeZone('Asia/Kolkata');
    $now = new DateTime('now', $tz);
    $b['date_human'] = $now->format('F d, Y');
    $b['date_iso']   = $now->format('Y-m-d\TH:i:sP');
    $b['date_day']   = $now->format('Y-m-d');
    return $b;
}

// -------------------------------------------------------------------------
// Build the article page from the existing blog template
// -------------------------------------------------------------------------
function buildArticle($tpl, $b, $heroPath, $sectionPaths, $allBlogs) {
    $url   = BTR_SITE . '/blogs/' . $b['slug'] . '.html';
    $img   = BTR_SITE . '/' . $heroPath;
    $full  = 'Buttercup Advertising Studio | ' . $b['title'];

    $h = $tpl;
    $h = mustReplace('#<title>.*?</title>#s', '<title>' . e($full) . '</title>', $h, 'title');
    $h = mustReplace('#<meta name="description" content="[^"]*">#', '<meta name="description" content="' . e($b['desc']) . '">', $h, 'description');
    $h = mustReplace('#<link rel="canonical" href="[^"]*">#', '<link rel="canonical" href="' . e($url) . '">', $h, 'canonical');
    $h = mustReplace('#<meta property="og:title" content="[^"]*">#', '<meta property="og:title" content="' . e($full) . '">', $h, 'og:title');
    $h = mustReplace('#<meta property="og:description" content="[^"]*">#', '<meta property="og:description" content="' . e($b['desc']) . '">', $h, 'og:description');
    $h = mustReplace('#<meta property="og:url" content="[^"]*">#', '<meta property="og:url" content="' . e($url) . '">', $h, 'og:url');
    $h = mustReplace('#<meta property="og:image" content="[^"]*">#', '<meta property="og:image" content="' . e($img) . '">', $h, 'og:image');
    $h = mustReplace('#<meta name="twitter:title" content="[^"]*">#', '<meta name="twitter:title" content="' . e($full) . '">', $h, 'twitter:title');
    $h = mustReplace('#<meta name="twitter:description" content="[^"]*">#', '<meta name="twitter:description" content="' . e($b['desc']) . '">', $h, 'twitter:description');
    $h = mustReplace('#<meta name="twitter:image" content="[^"]*">#', '<meta name="twitter:image" content="' . e($img) . '">', $h, 'twitter:image');

    $schema = [
        '@context' => 'https://schema.org',
        '@type' => 'BlogPosting',
        'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $url],
        'headline' => $b['title'],
        'description' => $b['desc'],
        'image' => $img,
        'author' => ['@type' => 'Person', 'name' => 'Sneha Vakta Shah', 'jobTitle' => 'Creative Director & Founder', 'url' => BTR_SITE . '/about-us.php'],
        'publisher' => ['@type' => 'Organization', 'name' => 'Buttercup Advertising Studio', 'url' => BTR_SITE . '/', 'logo' => ['@type' => 'ImageObject', 'url' => BTR_SITE . '/images/gravity/bas.png']],
        'datePublished' => $b['date_iso'],
        'dateModified' => $b['date_iso'],
    ];
    $json = json_encode($schema, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);
    $h = mustReplace('#<script type="application/ld\+json">.*?</script>#s', "<script type=\"application/ld+json\">\n  " . str_replace("\n", "\n  ", $json) . "\n  </script>", $h, 'schema');

    // Article body
    $t = e($b['title']);
    $body  = "\n    <div class=\"blog-rich_text w-richtext\">\n";
    $body .= richText($b['intro']) . "\n";
    foreach ($b['sections'] as $i => $s) {
        $body .= '      <h2>' . e($s['heading']) . "</h2>\n";
        if (!empty($sectionPaths[$i])) {
            $body .= '      <figure class="w-richtext-figure-type-image w-richtext-align-fullwidth" style="margin:1.5rem 0 1.75rem;"><div><img src="../' . e($sectionPaths[$i]) . '" alt="' . e($s['imageAlt']) . '" loading="lazy" style="border-radius:12px; width:100%; height:auto;" /></div></figure>' . "\n";
        }
        $body .= richText($s['text']) . "\n";
        if ($i === 0 && $b['quote'] !== '') {
            $body .= '      <blockquote>' . e($b['quote']) . "</blockquote>\n\n";
        }
    }
    $body .= <<<HTML
      <div class="blog-author-card" style="margin-top: 3.5rem; padding: 2rem; background: #fafaf8; border-radius: 12px; border: 1px solid rgba(0,0,0,0.06); display: flex; align-items: center; gap: 1.5rem;">
        <img src="../images/reviewlogo/World-near-me.png" alt="Buttercup Editorial" style="width: 64px; height: 64px; border-radius: 50%; object-fit: contain; background: #fff; padding: 4px; border: 1px solid rgba(0,0,0,0.08);" />
        <div>
          <div style="font-weight: 700; font-size: 1.1rem; color: #121212;">Written by Sneha Vakta & Team</div>
          <div style="font-size: 0.88rem; color: #666; margin-top: 0.2rem;">Brand Strategists & Creative Directors at Buttercup Advertising Studio</div>
        </div>
      </div>
    </div>

HTML;

    $heroSrc = '../' . e($heroPath);
    $heroAlt = e($b['heroAlt']);
    $header = <<<HTML
<!-- ARTICLE HEADER -->
  <section class="section">
    <div class="w-layout-blockcontainer container is-full w-container">
      <div class="blog-detail_header">
        <div class="w-layout-hflex blogs-date-wrp" style="display:flex; gap:0.5rem; align-items:center;">
          <span style="background:#121212; color:#fff; padding:0.2rem 0.75rem; border-radius:9999px; font-size:0.75rem; text-transform:uppercase; font-weight:600;">{$b['category_html']}</span>
          <span class="text-base is-medium">({$b['date_human']})</span>
          <span class="text-base is-medium">• {$b['read_time']}</span>
        </div>
        <h1 class="heading-2x_large" style="margin-top:1.5rem; line-height:1.15;">{$t}</h1>
      </div>
      <div class="spacer-2x_medium"></div>
      <img src="{$heroSrc}" alt="{$heroAlt}" class="blog-hero_image" style="border-radius:16px; width:100%; max-height:650px; object-fit:cover;" />
      <div class="spacer-2x_medium"></div>
      <div class="blog-content-wrapper">
        <div class="blog-content_col1">
          <div class="text-medium" style="font-weight:700;">{$t}</div>
          <div class="share-text_links_wrapper" style="margin-top:1.5rem;">
            <div class="text-2x_base">Share:</div>
            <div class="links-wrapper-article" style="display:flex; gap:0.75rem; margin-top:0.5rem;">
              <a href="https://www.linkedin.com/company/buttercup-advertising-studio/?originalSubdomain=in" target="_blank" rel="noopener noreferrer" class="article-social-link">LinkedIn</a>
              <a href="https://www.instagram.com/buttercupadvertisingstudio/" target="_blank" rel="noopener noreferrer" class="article-social-link">Instagram</a>
            </div>
          </div>
        </div>
        {$body}
      </div>
      <div class="footer-bottom-brand-wrap" aria-label="buttercup"><div class="footer-bottom-brand-text">buttercup</div></div>
    </div>
  </section>


HTML;
    $h = mustReplace('#<!-- ARTICLE HEADER -->.*?(?=<!-- RELATED POSTS -->)#s', $header, $h, 'article body');

    // Related posts: 4 most recent other blogs
    $others = array_values(array_filter($allBlogs, fn($x) => $x['slug'] !== $b['slug']));
    $related = array_slice(array_reverse($others), 0, 4);
    $cards = '';
    foreach ($related as $r) $cards .= relatedCardHtml($r);
    $h = mustReplace('#(<div role="list" class="grid-4-col w-dyn-items">).*?(\n        </div>\n      </div>\n    </div>\n  </section>)#s', fn($m) => $m[1] . "\n" . $cards . $m[2], $h, 'related posts');
    $h = preg_replace('#View all \d+ Articles#', 'View all ' . count($allBlogs) . ' Articles', $h, 1);
    return $h;
}

// -------------------------------------------------------------------------
// Blog listing (3D carousel) page — regenerated from the blog data list
// -------------------------------------------------------------------------
function readBlogData($html) {
    if (!preg_match('#window\.__BLOGS_DATA__ = (\[.*?\]);\s*\n#s', $html, $m)) throw new Exception('Template changed: blog data not found.');
    $data = json_decode($m[1], true);
    if (!is_array($data)) throw new Exception('Blog data could not be read.');
    return [$data, $m[0]];
}

function renderListing($html, $data) {
    [, $raw] = readBlogData($html);
    $total = count($data);
    if ($total < 1) throw new Exception('At least one blog must remain.');
    foreach ($data as $i => &$d) $d['id'] = $i + 1;
    unset($d);

    $html = str_replace($raw, 'window.__BLOGS_DATA__ = ' . json_encode($data, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . ";\n", $html);

    // Carousel cards
    $cards = "\n      ";
    foreach ($data as $i => $d) $cards .= cardHtml($d, $i);
    $html = mustReplace('#(<div class="em-carousel-track" id="em-track">).*?(\n    </div>\n\n    <!-- Drag / Swipe Hint -->)#s', fn($mm) => $mm[1] . $cards . $mm[2], $html, 'carousel cards');

    // Filters
    $counts = [];
    foreach ($data as $d) $counts[$d['category']] = ($counts[$d['category']] ?? 0) + 1;
    ksort($counts, SORT_NATURAL | SORT_FLAG_CASE);
    $f = "\n        <button class=\"em-filter-item is-active\" data-filter=\"all\"><span>All Articles</span><span class=\"em-count\">$total</span></button>";
    foreach ($counts as $cat => $n) {
        $f .= "\n<button class=\"em-filter-item\" data-filter=\"" . e($cat) . "\"><span>" . e($cat) . "</span><span class=\"em-count\">$n</span></button>";
    }
    $html = mustReplace('#(<div class="em-filter-drawer" id="filter-drawer">).*?(\n      </div>)#s', fn($mm) => $mm[1] . $f . $mm[2], $html, 'filters');

    // Scrubber ticks + counters
    $t = '';
    for ($i = 0; $i < $total; $i++) {
        $n = str_pad((string)($i + 1), 2, '0', STR_PAD_LEFT);
        $t .= "\n" . ($i === 0 ? '        ' : '') . '<button class="em-scrubber-tick' . ($i === 0 ? ' is-active' : '') . '" data-index="' . $i . '" aria-label="Go to article ' . $n . '"><span class="em-tick-bar"></span></button>';
    }
    $html = mustReplace('#(<div class="em-scrubber-ticks" id="scrubber-ticks">).*?(\n      </div>)#s', fn($mm) => $mm[1] . $t . $mm[2], $html, 'scrubber');
    $html = mustReplace('#(id="scrubber-wrap" role="slider" aria-valuemin="1" aria-valuemax=")\d+#', fn($mm) => $mm[1] . $total, $html, 'scrubber max');
    $html = mustReplace('#(id="scrubber-total">)\d+#', fn($mm) => $mm[1] . $total, $html, 'scrubber total');

    // Headline panel shows the first article
    $first = $data[0];
    $html = preg_replace_callback('#(id="headline-meta">).*?(</div>)#s', fn($mm) => $mm[1] . '01 / ' . $total . ' • ' . e(mb_strtoupper($first['category'])) . $mm[2], $html, 1);
    $html = preg_replace_callback('#(id="headline-title">).*?(</h2>)#s', fn($mm) => $mm[1] . e($first['title']) . $mm[2], $html, 1);
    $html = preg_replace_callback('#(id="headline-desc">).*?(</p>)#s', fn($mm) => $mm[1] . e($first['desc']) . $mm[2], $html, 1);
    $html = preg_replace_callback('#<a href="[^"]*"( class="em-headline-btn" id="headline-cta">)#', fn($mm) => '<a href="../../blogs/' . e($first['slug']) . '.html"' . $mm[1], $html, 1);
    return $html;
}

function buildListing($html, $newBlog, &$allBlogs) {
    [$data] = readBlogData($html);
    foreach ($data as $d) {
        if (($d['slug'] ?? '') === $newBlog['slug']) throw new Exception('A blog with this URL already exists. Change the title or slug.');
    }
    $data[] = [
        'id' => count($data) + 1,
        'slug' => $newBlog['slug'],
        'title' => $newBlog['title'],
        'category' => $newBlog['category'],
        'date' => $newBlog['date_human'],
        'read_time' => $newBlog['read_time'],
        'desc' => $newBlog['desc'],
        'image' => $newBlog['image'],
    ];
    $allBlogs = $data;
    return renderListing($html, $data);
}

function buildSitemap($xml, $b, $heroPath) {
    if (strpos($xml, '/blogs/' . $b['slug'] . '.html<') !== false) return $xml;
    $entry = "  <url>\n    <loc>" . BTR_SITE . '/blogs/' . e($b['slug']) . ".html</loc>\n    <lastmod>{$b['date_day']}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.85</priority>\n    <image:image>\n      <image:loc>" . BTR_SITE . '/' . e($heroPath) . "</image:loc>\n      <image:title>" . e($b['title']) . "</image:title>\n    </image:image>\n  </url>\n";
    $pos = strrpos($xml, '</urlset>');
    if ($pos === false) throw new Exception('sitemap.xml is not valid.');
    return substr($xml, 0, $pos) . $entry . substr($xml, $pos);
}

function removeFromSitemap($xml, $slug) {
    return preg_replace('#[ \t]*<url>\s*<loc>[^<]*/blogs/' . preg_quote($slug, '#') . '\.html</loc>.*?</url>\n?#s', '', $xml);
}

// Replace related-post cards that point at a deleted blog with another article
function fixRelatedLinks($html, $deletedSlug, $data, $ownSlug) {
    $pat = '#\n[ \t]*<div role="listitem" class="w-dyn-item">\s*<a href="\.\./blogs/' . preg_quote($deletedSlug, '#') . '\.html" class="cards w-inline-block">.*?</a>\s*</div>\n#s';
    if (!preg_match($pat, $html)) return null;
    preg_match_all('#<a href="\.\./blogs/([a-z0-9-]+)\.html" class="cards#', $html, $mm);
    $used = array_merge($mm[1], [$ownSlug, $deletedSlug]);
    $replacement = null;
    foreach (array_reverse($data) as $d) {
        if (!in_array($d['slug'], $used, true)) { $replacement = $d; break; }
    }
    return preg_replace($pat, $replacement ? "\n" . relatedCardHtml($replacement) : "\n", $html, 1);
}

// -------------------------------------------------------------------------
// GitHub: one atomic commit (files to write + paths to delete)
// -------------------------------------------------------------------------
function commitFiles($files, $deletePaths, $message) {
    $repo = '/repos/' . BTR_REPO;
    [$c, $ref] = gh('GET', "$repo/git/ref/heads/" . BTR_BRANCH);
    if ($c !== 200) throw new Exception("GitHub: could not read branch (HTTP $c).");
    $baseSha = $ref['object']['sha'];
    [$c, $commit] = gh('GET', "$repo/git/commits/$baseSha");
    if ($c !== 200) throw new Exception("GitHub: could not read last commit (HTTP $c).");

    $tree = [];
    foreach ($files as $path => $f) {
        $content = isset($f['bin']) ? base64_encode($f['bin']) : base64_encode($f['text']);
        [$c, $blob] = gh('POST', "$repo/git/blobs", ['content' => $content, 'encoding' => 'base64']);
        if ($c !== 201) throw new Exception("GitHub: upload failed for $path (HTTP $c).");
        $tree[] = ['path' => $path, 'mode' => '100644', 'type' => 'blob', 'sha' => $blob['sha']];
    }
    foreach ($deletePaths as $path) {
        $tree[] = ['path' => $path, 'mode' => '100644', 'type' => 'blob', 'sha' => null];
    }
    [$c, $newTree] = gh('POST', "$repo/git/trees", ['base_tree' => $commit['tree']['sha'], 'tree' => $tree]);
    if ($c !== 201) throw new Exception("GitHub: could not build commit (HTTP $c).");
    [$c, $newCommit] = gh('POST', "$repo/git/commits", ['message' => $message, 'tree' => $newTree['sha'], 'parents' => [$baseSha]]);
    if ($c !== 201) throw new Exception("GitHub: could not create commit (HTTP $c).");
    [$c] = gh('PATCH', "$repo/git/refs/heads/" . BTR_BRANCH, ['sha' => $newCommit['sha'], 'force' => false]);
    if ($c !== 200) throw new Exception('GitHub: the site changed at the same moment. Please try again.');
    return $newCommit['sha'];
}

// Template = any existing blog article (first one that can be read)
function pickTemplate($data, $reader) {
    foreach ($data as $d) {
        $html = $reader('blogs/' . $d['slug'] . '.html');
        if ($html && strpos($html, '<!-- ARTICLE HEADER -->') !== false && strpos($html, '<!-- RELATED POSTS -->') !== false) return $html;
    }
    throw new Exception('No blog template found.');
}

function localFile($path) {
    $f = realpath(__DIR__ . '/..') . '/' . $path;
    return is_file($f) ? file_get_contents($f) : null;
}

// -------------------------------------------------------------------------
// Router
// -------------------------------------------------------------------------
if (defined('BTR_LIB_ONLY')) return;

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['success' => false, 'error' => 'POST only']);

$payload = json_decode(file_get_contents('php://input') ?: '{}', true);
if (!is_array($payload)) out(400, ['success' => false, 'error' => 'Invalid JSON']);

if (!hash_equals(BTR_PASSWORD, (string)($payload['password'] ?? ''))) {
    out(403, ['success' => false, 'error' => 'Incorrect password']);
}

$action = $payload['action'] ?? '';

try {
    if ($action === 'status') {
        out(200, ['success' => true, 'configured' => (bool)loadToken(), 'storage' => (bool)privateDir()]);
    }

    if ($action === 'save_token') {
        $token = trim((string)($payload['token'] ?? ''));
        if (!preg_match('/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/', $token)) throw new Exception('This does not look like a GitHub token.');
        $f = tokenFile();
        if (!$f) throw new Exception('Server storage folder is not writable.');
        $old = is_file($f) ? file_get_contents($f) : null;
        file_put_contents($f, json_encode(['token' => $token, 'saved' => date('c')]));
        @chmod($f, 0600);
        [$code, $repo] = gh('GET', '/repos/' . BTR_REPO);
        if ($code !== 200 || empty($repo['permissions']['push'])) {
            if ($old !== null) file_put_contents($f, $old); else @unlink($f);
            throw new Exception('Token saved check failed: it needs "Contents: Read and write" access to ' . BTR_REPO . '.');
        }
        out(200, ['success' => true, 'message' => 'GitHub connected. Publishing is ready.']);
    }

    if ($action === 'list') {
        $listing = loadToken() ? ghFile(BTR_LISTING) : localFile(BTR_LISTING);
        if (!$listing) throw new Exception('Could not read the blog list.');
        [$data] = readBlogData($listing);
        out(200, ['success' => true, 'blogs' => $data]);
    }

    if ($action === 'delete') {
        if (!loadToken()) throw new Exception('Publishing is not connected to GitHub yet.');
        $slug = slugify($payload['slug'] ?? '');
        if ($slug === '') throw new Exception('No blog selected.');
        $listing = ghFile(BTR_LISTING);
        $sitemap = ghFile(BTR_SITEMAP);
        if (!$listing || !$sitemap) throw new Exception('Could not read site files from GitHub.');
        [$data] = readBlogData($listing);
        $target = null;
        foreach ($data as $d) if ($d['slug'] === $slug) $target = $d;
        if (!$target) throw new Exception('This blog was not found. It may already be deleted.');
        $remaining = array_values(array_filter($data, fn($d) => $d['slug'] !== $slug));
        if (!$remaining) throw new Exception('You cannot delete the last blog.');

        $files = [
            BTR_LISTING => ['text' => renderListing($listing, $remaining)],
            BTR_SITEMAP => ['text' => removeFromSitemap($sitemap, $slug)],
        ];
        $delete = [];
        if (ghFile('blogs/' . $slug . '.html') !== null) $delete[] = 'blogs/' . $slug . '.html';

        // Images uploaded by the Blog Editor live in images/blogs/<slug>/
        [$c, $dir] = gh('GET', '/repos/' . BTR_REPO . '/contents/images/blogs/' . $slug . '?ref=' . BTR_BRANCH);
        if ($c === 200 && is_array($dir)) foreach ($dir as $item) if (($item['type'] ?? '') === 'file') $delete[] = $item['path'];

        // Other articles that recommend the deleted blog get a different related article
        foreach ($remaining as $d) {
            $path = 'blogs/' . $d['slug'] . '.html';
            $html = ghFile($path);
            if (!$html) continue;
            $fixed = fixRelatedLinks($html, $slug, $remaining, $d['slug']);
            if ($fixed !== null && $fixed !== $html) $files[$path] = ['text' => $fixed];
        }

        $sha = commitFiles($files, $delete, 'Delete blog: ' . $target['title']);
        out(200, ['success' => true, 'deleted' => $slug, 'title' => $target['title'], 'commit' => $sha, 'total' => count($remaining)]);
    }

    if ($action === 'preview' || $action === 'publish') {
        $isPublish = $action === 'publish';
        $b = validateBlog($payload['blog'] ?? [], $isPublish);
        $b['category_html']  = e($b['category']);
        $b['read_time_html'] = e($b['read_time']);

        $dir = 'images/blogs/' . $b['slug'];
        $files = [];
        $heroPath = $dir . '/hero.jpg';
        if (!empty($b['heroImage'])) {
            [$bin, $ext] = decodeImage($b['heroImage'], 'Main image');
            $heroPath = "$dir/hero.$ext";
            $files[$heroPath] = ['bin' => $bin];
        }
        $sectionPaths = [];
        foreach ($b['sections'] as $i => $s) {
            if (!empty($s['image'])) {
                [$bin, $ext] = decodeImage($s['image'], 'Section ' . ($i + 1) . ' image');
                $p = "$dir/section-" . ($i + 1) . ".$ext";
                $sectionPaths[$i] = $p;
                $files[$p] = ['bin' => $bin];
            }
        }
        $b['image'] = $heroPath;

        $useGitHub = (bool)loadToken();
        $reader = $useGitHub ? 'ghFile' : 'localFile';
        $listing = $reader(BTR_LISTING);
        if (!$listing) throw new Exception('Could not read the blog list.');
        [$data] = readBlogData($listing);
        $tpl = pickTemplate($data, $reader);

        if (!$isPublish) {
            $all = [];
            $newListing = buildListing($listing, $b, $all);
            $html = buildArticle($tpl, $b, $heroPath, $sectionPaths, $all);
            out(200, ['success' => true, 'html' => $html, 'slug' => $b['slug'], 'heroPath' => $heroPath, 'sectionPaths' => $sectionPaths]);
        }

        if (!$useGitHub) throw new Exception('Publishing is not connected to GitHub yet. Open "Publishing setup" and save the token once.');
        if (ghFile('blogs/' . $b['slug'] . '.html') !== null) throw new Exception('A blog with this URL already exists. Change the title or slug.');
        $sitemap = ghFile(BTR_SITEMAP);
        if (!$sitemap) throw new Exception('Could not read sitemap from GitHub.');

        $all = [];
        $newListing = buildListing($listing, $b, $all);
        $article    = buildArticle($tpl, $b, $heroPath, $sectionPaths, $all);

        $files['blogs/' . $b['slug'] . '.html'] = ['text' => $article];
        $files[BTR_LISTING] = ['text' => $newListing];
        $files[BTR_SITEMAP] = ['text' => buildSitemap($sitemap, $b, $heroPath)];

        $sha = commitFiles($files, [], 'Publish blog: ' . $b['title']);
        out(200, [
            'success' => true,
            'slug' => $b['slug'],
            'url' => BTR_SITE . '/blogs/' . $b['slug'] . '.html',
            'listing' => BTR_SITE . '/pages/blogs/?blog=' . $b['slug'],
            'commit' => $sha,
            'total' => count($all),
        ]);
    }

    out(400, ['success' => false, 'error' => 'Unknown action']);
} catch (Throwable $ex) {
    out(422, ['success' => false, 'error' => $ex->getMessage()]);
}
