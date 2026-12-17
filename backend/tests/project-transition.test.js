import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectTransitionName,transitionProjectSlug,eligibleCoverNavigation} from '../../frontend/lib/project-transition.js';
test('native transition only enhances a matching same-origin public cover click',()=>{
 const origin='https://example.test',base={origin,href:'/projects/sweden-acne',slug:'sweden-acne'};
 assert.equal(projectTransitionName('sweden-acne'),'krm-cover-sweden-acne');assert.equal(projectTransitionName('x;display:none'),null);
 assert.equal(transitionProjectSlug('/projects/sweden-acne?lang=tr',origin),'sweden-acne');
 assert.equal(eligibleCoverNavigation(base),true);
 for(const extra of [{defaultPrevented:true},{button:1},{modified:true},{target:'_blank'},{download:true},{href:'https://other.test/projects/sweden-acne'},{href:'/admin'},{href:'/projects/other'},{href:'/projects/sweden-acne#image'}])assert.equal(eligibleCoverNavigation({...base,...extra}),false);
});
