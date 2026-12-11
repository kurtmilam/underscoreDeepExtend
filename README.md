# <a id="deepExtend"></a> _.deepExtend &middot; [![GitHub stars](https://img.shields.io/github/stars/xioup/underscoredeepextend.svg?style=social)](https://github.com/xioup/underscoredeepextend) [![npm](https://img.shields.io/npm/dt/underscore-deep-extend.svg)](https://www.npmjs.com/package/underscore-deep-extend)

A deep extend implementation with added sugar for [underscore](http://underscorejs.org/), [lodash](http://lodash.com/) and friends.

Based conceptually on the [_.extend()](http://underscorejs.org/#extend) function in underscore.js.

[![npm version](https://badge.fury.io/js/underscore-deep-extend.svg)](http://badge.fury.io/js/underscore-deep-extend)

## Installation:

    npm install underscore-deep-extend

## Dependency: 

One of 

- [underscore.js](http://underscorejs.org/)
- [lodash.js](http://lodash.com/)
- another library that provides `_.each`, `_.isArray`, `_.isDate`, `_.isFunction`,
  `_.isNull`, `_.isObject`, `_.isString`, `_.isUndefined`, `_.clone` and `_.reject`.

Mix the function in under the name `deepExtend`, as shown below. Nested objects
and arrays are merged by calling `_.deepExtend`, so under any other name merging
them throws a TypeError.

## Usage:

Load it, either as is (in the browser), as an AMD module, or as a CommonJS/Node.js module), then mix it in with the parent library (which must be explicitly injected):

    _.mixin( { deepExtend: underscoreDeepExtend( _ ) } )
    
Call it like this:

    const myObj = _.deepExtend( grandparent, child, grandchild, greatgrandchild )

Or this: 

    _.deepExtend( myObj, child, grandchild, greatgrandchild )

## Notes

### Keep it DRY.

This function is especially useful if you're working with JSON config documents. It allows you to create a default
config document with the most common settings, then override those settings for specific cases. It accepts any
number of objects as arguments, giving you fine-grained control over your config document hierarchy.

### Special Features and Considerations:

- parentRE allows you to concatenate strings. example:

  ``` Javascript
  const obj = _.deepExtend( { url: "www.example.com" }
                          , { url: "http://#{_}/path/to/file.html" } 
                          )
  
  console.log( obj.url )
  ```
  output: `http://www.example.com/path/to/file.html`

- `#{_}` also works as a placeholder in an array. To keep a parent element
  unchanged, use `"#{_}"` for a string, `{}` for an object and `[]` for an
  array. Elements past the end of a shorter child array are left as they are:

  ``` Javascript
  const arr = _.deepExtend( [ "foo",  { id: 1234 }, true,  [ 250, 500 ], 100 ]
                          , [ "#{_}", {},           false, [] ]
                          )
  console.log( arr )
  ```
  output: `[ "foo", { id: 1234 }, false, [ 250, 500 ], 100 ]`

- Caution: `#{_}` converts the parent value to a string, so use it only for
  string parents. A number, boolean, object or array becomes its string form:

  ``` Javascript
  const arr = _.deepExtend( [ 100,    { id: 1234 }, [ 250, 500 ] ]
                          , [ "#{_}", "#{_}",       "#{_}" ]
                          )
  console.log( arr )
  ```
  output: `[ "100", "[object Object]", "250,500" ]`

- Array order is important. example:

  ``` Javascript
  const arr = _.deepExtend( [ 1, 2, 3, 4 ]
                          , [ 1, 4, 3, 2 ]
                          )

  console.log( arr )
  ```
  output: `[ 1, 4, 3, 2 ]`


- To remove an element from a nested array, set the same index to `null` in the
  child. Later elements move down one place:

  ``` Javascript
  const obj = _.deepExtend( { arr: [ "a",    "b",  "c", "d" ] }
                          , { arr: [ "#{_}", null ] }
                          )

  console.log( obj.arr )
  ```
  output: `[ "a", "c", "d" ]`

  This works only where the child's array is merged into one the parent already
  holds. It then removes every `null` from the merged result, including any
  already in the parent's array. A `null` stays in a top-level array (the first
  argument). It also stays where the parent holds nothing or `null` at that key:
  the child's array is then copied, not merged.

## Support

1.x is the current line. When 2.0.0 is released, 1.x will receive security
fixes only until at least December 31, 2030. The commitment will then be
reviewed. [SECURITY.md](https://github.com/kurtmilam/underscoreDeepExtend/blob/master/SECURITY.md)
lists the supported versions and explains how to report a vulnerability.

## License

Copyright (C) 2012-2026 Kurt Milam - http://xioup.com 

License: MIT

Original source: https://gist.github.com/1868955
