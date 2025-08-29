var fs = require("fs");
var browserify = require("browserify");
var exorcist   = require('exorcist');

const OUT_DIR = './dist';

const IS_DEV = process.env.DEV_BUILD && true;
//const IS_DEV = true;
if (IS_DEV) {
  console.log('Building DEV');
} else {
  console.log('Building PROD');
}

function guess_content_type(v) {
    if (v.indexOf('.css') !== -1) {
        return 'css';
    }
    if (v.indexOf('css/') !== -1) {
        return 'css';
    }
    if (v.indexOf('.js') !== -1) {
        return 'js';
    }
    if (v.indexOf('js/') !== -1) {
        return 'js';
    }
    if (v.indexOf('js') !== -1) {
        return 'js';
    }
    if (v.indexOf('css') !== -1) {
        return 'css';
    }
    throw new Error(`Unknown content type for ${v}`);
}

function is_static(v) {
    return !(
        v.startsWith('http://')
        || v.startsWith('https://')
        || v.startsWith('/')
    );
}

// https://stackoverflow.com/a/7616484
const cyrb53 = (str, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for(let i = 0, ch; i < str.length; i++) {
        ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1  = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2  = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);

    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
};

var bundle_out = {};

async function process_bundle(conf_f, name) {
  let conf_dir = conf_f.split('/');
  conf_dir.pop();
  conf_dir = conf_dir.join('/');

  let conf = JSON.parse(fs.readFileSync(conf_f));
  if (conf.bundle) {
    conf = conf.bundle;
  }

  if (!conf.entrypoint) {
    throw new Error(`No entrypoint for ${conf_f}`);
  }
  let entrypoint = `${conf_dir}/${conf.entrypoint}`;

  let fname = `${name}.bundle.js`;
  if (!IS_DEV) {
    fname = `${name}.${cyrb53(name, 18472535)}.bundle.min.js`;
    console.log('Building production bundle', fname);
  } else {
    console.log('Building dev bundle', fname);
  }

  if (IS_DEV) {
    fs.copyFileSync(
      './src/config-dev.js',
      './src/config.js'
    );
  } else {
    fs.copyFileSync(
      './src/config-prod.js',
      './src/config.js'
    );
  }


  console.warn(`Entrypoint: ${entrypoint}`);

  mkdir_p(`${OUT_DIR}/static/bundle/`);

  let output = `${OUT_DIR}/static/bundle/${fname}`;
  let b = await browserify(entrypoint, {
    plugin: [
      [ require('esmify'), { /* ... options ... */ } ]
    ],
    debug: IS_DEV
  })
  .transform("babelify", {
    presets: [
      ["@babel/preset-env", {
        "targets": "last 2 versions"
      }]
    ],
  });

  if (IS_DEV) {
    // pass
  } else {
    // https://github.com/browserify/tinyify#more-options
    b = b.transform('@browserify/uglifyify', { global: false });
    //b = b.plugin('common-shakeify');
    //b = b.plugin('browser-pack-flat/plugin');
    ;
  }

  b = b.bundle();

  if (IS_DEV) {
    // Source maps
    b = b.pipe(exorcist(`${output}.map`))
    ;
  } else {
    b = b.pipe(require('minify-stream')({ sourceMap: false }))
    ;
  }

  // Save file to disk
  b = b.pipe(fs.createWriteStream(output))
  .on('end',()=>{
    console.log(`Built ${output}`)
  })
  ;

  let cur_bundle = bundle_out[name];
  if (!cur_bundle) {
    bundle_out[name] = {
      js: [],
      css: [],
      dev: IS_DEV,
    };
    cur_bundle = bundle_out[name];
  }

  // Vendor dependencies
  for (let v of (conf.vendor || [])) {
    let e = {
      bundle: false,
      third_party: true,
    };
    let p = null;
    let src = null;

    if (typeof(v) === 'string') {
      v = {src: v};
    }

    let vt = v.type || guess_content_type(v.src);

    if (vt == 'js') {
      p = cur_bundle.js;
      src = `js/vendor/${v.src}`;
    } else if (vt == 'css') {
      p = cur_bundle.css;
      src = `css/vendor/${v.src}`;
    } else {
      throw new Error(`Unknown vendor type ${vt}`);
    }

    if (!is_static(v.src)) {
      e.static = false;
      e.src = v.src;
      e.crossorigin = true;
    } else {
      e.static = true;
      e.src = src;
      // TODO record integrity hash
    }

    p.push(e);
  }

  // Add bundle js
  cur_bundle.js.push({
    static: true,
    bundle: true,
    src: `bundle/${fname}`,
  });

  // Style
  for (let st of (conf.style || [])) {
    cur_bundle.css.push({
      static: true,
      bundle: false,
      src: `css/${st}`,
    });
  }

  // Theme
  for (let th of (conf.theme || [])) {
    let src = `css/theme/${th}`;
    if (!is_static(th)) {
      src = th;
    }
    cur_bundle.css.push({
      static: is_static(th),
      bundle: false,
      src: `css/theme/${th}`,
    });
  }

  cur_bundle.pages = conf.pages || [];

  bundle_out[name] = cur_bundle;

  update_html_files(bundle_out[name]);
}
function mkdir_p(path) {
    if (!fs.existsSync(path)) {
        fs.mkdirSync(path, {
            recursive: true
        });
    }
}
async function copy_contents_of_directory(src, dest) {
    if (!fs.existsSync(dest)) {
        mkdir_p(dest);
    }
    let files = fs.readdirSync(src);
    for (let f of files) {
        let src_f = `${src}/${f}`;
        let dest_f = `${dest}/${f}`;
        if (fs.lstatSync(src_f).isDirectory()) {
            mkdir_p(dest_f);
            await copy_contents_of_directory(src_f, dest_f);
        } else {
            fs.copyFileSync(src_f, dest_f);
        }
    }
}

async function main() {
    await copy_contents_of_directory('./static/', `${OUT_DIR}/static/`);
    await copy_contents_of_directory('./html/', `${OUT_DIR}/`);
    // Copy ../internal-tests.js into static
    await process_bundle('./package.json', 'app');
  
    // Write bundle metadata to OUT_DIR
    fs.writeFileSync(
      `${OUT_DIR}/bundle.json`,
      JSON.stringify(bundle_out, null, 2)
    );
  }

function update_html_files(bundle) {
    for (let p of bundle.pages || []) {
        let name = p;
        if (name.startsWith('./html/')) {
            name = p.slice(7);
        } else if (name.startsWith('html/')) {
            name = p.slice(5);
        }
        console.log('Updating', name);

        let in_path = `${OUT_DIR}/${name}`;
        let html = fs.readFileSync(in_path, 'utf-8');

        let {head, tail} = create_bundle_html(bundle);
        html = html.replace('<!--BUNDLE-HEAD-->', head);
        html = html.replace('<!--BUNDLE-TAIL-->', tail);

        let out_p = `${OUT_DIR}/${name}`;
        fs.writeFileSync(out_p, html);
    }
}

function create_bundle_html(bundle) {
    let head = '';
    let tail = '';

    for (let j of bundle.js || []) {
        if (!j.static) {
            tail += `<script src="${j.src}" crossorigin="${j.crossorigin ? 'anonymous' : 'none'}"></script>`;
        } else {
            tail += `<script src="/static/${j.src}"></script>`;
        }
        tail += '\n    ';
    }
    for (let c of bundle.css || []) {
        if (!c.static) {
            head += `<link rel="stylesheet" href="${c.src}" />`;
        } else {
            head += `<link rel="stylesheet" href="/static/${c.src}" />`;
        }
        head += '\n    ';
    }

    return {head, tail};
}


main();
