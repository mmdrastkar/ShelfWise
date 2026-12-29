use serde_json::Value;
use std::collections::{BTreeMap as Map, BTreeSet};
type Vector = Map<i32, f64>;
fn cosine(a: &Vector, b: &Vector) -> f64 {
    let norm = |x: &Vector| x.values().map(|v| v * v).sum::<f64>().sqrt();
    let denom = norm(a) * norm(b);
    if denom == 0. {
        return 0.;
    }
    a.iter()
        .map(|(k, v)| v * b.get(k).unwrap_or(&0.))
        .sum::<f64>()
        / denom
}
pub fn rank(me: i32, books: &Value, signals: Vec<(i32, i32, i32)>, weight: f64) -> Vec<i32> {
    let mut users: Map<i32, Vector> = Map::new();
    for (reader, book, rating) in signals {
        users
            .entry(reader)
            .or_default()
            .insert(book, rating as f64 / 5.);
    }
    let own = users.remove(&me).unwrap_or_default();
    let peers: Vec<_> = users.values().map(|v| (cosine(&own, v), v)).collect();
    let mut tags = Map::new();
    let mut profile = Vector::new();
    let mut dictionary = BTreeSet::new();
    for b in books.as_array().unwrap() {
        let id = b["id"].as_i64().unwrap() as i32;
        let mut vector = Map::new();
        for tag in b["categories"].as_array().unwrap() {
            let key = tag.as_str().unwrap();
            dictionary.insert(key);
            vector.insert(key, 1.);
        }
        tags.insert(id, vector);
    }
    let index: Map<_, _> = dictionary
        .into_iter()
        .enumerate()
        .map(|(i, s)| (s, i as i32))
        .collect();
    let features: Map<_, Vector> = tags
        .into_iter()
        .map(|(id, v)| (id, v.into_keys().map(|s| (index[s], 1.)).collect()))
        .collect();
    for (id, v) in &features {
        if let Some(rating) = own.get(id) {
            for tag in v.keys() {
                *profile.entry(*tag).or_default() += rating;
            }
        }
    }
    let mut scores = Vec::new();
    for (id, v) in features {
        if own.contains_key(&id) {
            continue;
        }
        let mut total = 0.;
        let mut denom: f64 = 0.;
        for (sim, ratings) in &peers {
            let w = if own.is_empty() { 1. } else { *sim };
            total += w * ratings.get(&id).unwrap_or(&0.);
            denom += w;
        }
        let collaborative = total / denom.max(1.);
        let score = if own.is_empty() {
            collaborative
        } else {
            weight * cosine(&profile, &v) + (1. - weight) * collaborative
        };
        scores.push((id, score));
    }
    scores.sort_by(|a, b| b.1.total_cmp(&a.1));
    scores.into_iter().take(6).map(|s| s.0).collect()
}
#[test]
fn leave_one_out() {
    let books = serde_json::json!([{"id":1,"categories":["a"]},{"id":2,"categories":["b"]},{"id":3,"categories":["a"]}]);
    for w in [0., 0.5, 1.] {
        let ranked = rank(1, &books, vec![(1, 1, 5), (2, 1, 5), (2, 3, 4)], w);
        assert_eq!(ranked, vec![3, 2]);
    }
    assert_eq!(rank(9, &books, vec![(1, 2, 4)], 0.5)[0], 2);
}
