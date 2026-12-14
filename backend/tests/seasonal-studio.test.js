import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSettingsModule} from '../src/routes/settings.js';

function fixture(){
    let data={
        email:'studio@example.com',
        terms:'Existing terms',
        homepageHero:'existing-project',
        homepageHeroMode:'manual'
    };
    let revision=1;

    const db={
        transaction:async fn=>fn(),
        prepare(sql){
            if(sql.startsWith('SELECT')){
                return {
                    get:async()=>({
                        data:JSON.stringify(data),
                        revision
                    })
                };
            }

            if(sql.startsWith('UPDATE settings')){
                return {
                    run:async(value,expected)=>{
                        if(expected!==revision)return {changes:0};
                        data=JSON.parse(value);
                        revision++;
                        return {changes:1};
                    }
                };
            }

            throw new Error('Unexpected query');
        }
    };

    const route=createSettingsModule({
        db,
        auth:{
            requireAdmin:async req=>{
                if(!req.admin)throw new Error('Unauthorized');
            }
        },
        fail:(status,message)=>{
            throw Object.assign(new Error(message),{status});
        },
        json:value=>value,
        parseBody:async req=>req.body
    });

    const save=(seasonal,rev=revision)=>route.save({
        admin:true,
        body:{
            email:data.email,
            terms:data.terms,
            revision:rev,
            seasonal
        }
    });

    return {route,save};
}

test('Seasonal Studio provides safe defaults',async()=>{
    const {route}=fixture();
    const result=await route.get({admin:true});

    assert.deepEqual(result.seasonal,{
        mode:'auto',motion:true,disabled:[]
    });
});

test('Seasonal settings persist without changing existing hero',async()=>{
    const {route,save}=fixture();

    await save({
        mode:'croatia',
        motion:false,
        disabled:['halloween']
    });

    const result=await route.publicSettings();

    assert.equal(result.seasonal.mode,'croatia');
    assert.equal(result.seasonal.motion,false);
    assert.deepEqual(result.seasonal.disabled,['halloween']);
    assert.equal(result.homepageHero,'existing-project');
    assert.equal(result.terms,'Existing terms');
});

test('Invalid seasonal modes are rejected',async()=>{
    const {save}=fixture();

    await assert.rejects(()=>save({
        mode:'invalid',
        motion:true,
        disabled:[]
    }));
});

test('Stale seasonal writes cannot overwrite saved settings',async()=>{
    const {route,save}=fixture();

    await save({mode:'croatia',motion:true,disabled:[]});

    await assert.rejects(
        ()=>save({mode:'off',motion:true,disabled:[]},1),
        {status:409}
    );

    assert.equal(
        (await route.publicSettings()).seasonal.mode,
        'croatia'
    );
});

test('Anonymous visitors cannot edit seasonal settings',async()=>{
    const {route}=fixture();
    await assert.rejects(
        ()=>route.save({admin:false}),
        /Unauthorized/
    );
});